'use strict';

const express = require('express');
const { HttpError, requireAuth, requireRole, requireParentLink } = require('../auth/middleware');
const { rateLimit } = require('../middleware/rate-limit');
const students = require('./students');
const trips = require('./trips');
const payments = require('./payments');
const documents = require('./documents');
const parents = require('./parents');
const { buildDashboard } = require('./journey');

function dataStoreError(error) {
  if (error instanceof HttpError) return error;
  console.error('[MTB-DATA]', JSON.stringify({ event: 'parent_datastore_read_failed', error_name: error?.name || 'Error', error_message: error?.message || String(error) }));
  return new HttpError(503, 'DATA_STORE_UNAVAILABLE', 'Parent trip data is temporarily unavailable.');
}

function createParentDataRouter() {
  const router = express.Router();
  router.use(rateLimit({ windowMs: 60_000, max: 120 }));

  router.get('/students/:id/dashboard', requireAuth(), requireRole('Parent'), requireParentLink({ param: 'id' }), async (req, res, next) => {
    try {
      const zcql = req.catalyst.zcql();
      const student = await students.getByRowId(zcql, req.authorizedStudentRowId);
      if (!student) throw new HttpError(404, 'STUDENT_NOT_FOUND', 'Student was not found.');
      const trip = await trips.getByRowId(zcql, student.trip_id);
      if (!trip) throw new HttpError(404, 'TRIP_NOT_FOUND', 'Trip was not found.');
      const [school, installments, documentTypes, studentDocuments] = await Promise.all([
        trips.getSchool(zcql, trip.school_id),
        payments.listInstallmentsByStudent(zcql, req.authorizedStudentRowId),
        documents.listTypes(zcql),
        documents.listByStudent(zcql, req.authorizedStudentRowId),
      ]);
      res.json(buildDashboard({ student, trip, school, installments, documentTypes, studentDocuments }));
    } catch (error) { next(dataStoreError(error)); }
  });

  router.get('/students/:id/payments', requireAuth(), requireRole('Parent'), requireParentLink({ param: 'id' }), async (req, res, next) => {
    try {
      const zcql = req.catalyst.zcql();
      const [installments, paymentRows] = await Promise.all([
        payments.listInstallmentsByStudent(zcql, req.authorizedStudentRowId),
        payments.listPaymentsByStudent(zcql, req.authorizedStudentRowId),
      ]);
      res.json(payments.joinInstallments(installments, paymentRows));
    } catch (error) { next(dataStoreError(error)); }
  });

  router.get('/students/:id/documents', requireAuth(), requireRole('Parent'), requireParentLink({ param: 'id' }), async (req, res, next) => {
    try {
      const zcql = req.catalyst.zcql();
      const [types, submitted] = await Promise.all([
        documents.listTypes(zcql),
        documents.listByStudent(zcql, req.authorizedStudentRowId),
      ]);
      res.json(documents.joinTypesAndDocuments(types, submitted));
    } catch (error) { next(dataStoreError(error)); }
  });

  router.get('/students/:id/trip', requireAuth(), requireRole('Parent'), requireParentLink({ param: 'id' }), async (req, res, next) => {
    try {
      const zcql = req.catalyst.zcql();
      const student = await students.getByRowId(zcql, req.authorizedStudentRowId);
      if (!student) throw new HttpError(404, 'STUDENT_NOT_FOUND', 'Student was not found.');
      const trip = await trips.getByRowId(zcql, student.trip_id);
      if (!trip) throw new HttpError(404, 'TRIP_NOT_FOUND', 'Trip was not found.');
      const school = await trips.getSchool(zcql, trip.school_id);
      res.json({ title: String(trip.title || ''), tourId: String(trip.tour_id || ''), destination: String(trip.destination || ''), startDate: String(trip.start_date || '').slice(0, 10), endDate: String(trip.end_date || '').slice(0, 10), school: String(school?.name || '') });
    } catch (error) { next(dataStoreError(error)); }
  });

  router.get('/me/students', requireAuth(), requireRole('Parent'), async (req, res, next) => {
    try {
      const zcql = req.catalyst.zcql();
      const parent = await parents.getByUserId(zcql, req.auth.userId);
      if (!parent) throw new HttpError(403, 'PARENT_PROFILE_NOT_FOUND', 'Your parent profile is not linked to the Data Store.');
      const linked = await parents.listLinkedStudents(zcql, parent.ROWID);
      const result = [];
      for (const { student } of linked) {
        const trip = await trips.getByRowId(zcql, student.trip_id);
        result.push({ id: String(student.student_code), name: String(student.name || ''), initials: String(student.initials || ''), className: String(student.class_name || ''), ...(trip ? { tripTitle: String(trip.title || ''), tourId: String(trip.tour_id || '') } : {}) });
      }
      res.json(result);
    } catch (error) { next(dataStoreError(error)); }
  });

  return router;
}

module.exports = { createParentDataRouter, dataStoreError };
