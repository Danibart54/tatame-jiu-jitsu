ALTER TABLE "Training" DROP CONSTRAINT valid_session,
ADD CONSTRAINT valid_session CHECK ("version" > 0 AND (
  (NOT deleted AND "durationMinutes" BETWEEN 1 AND 1440) OR
  (deleted AND "durationMinutes" = 0 AND "date" = '' AND notes = '')
));
