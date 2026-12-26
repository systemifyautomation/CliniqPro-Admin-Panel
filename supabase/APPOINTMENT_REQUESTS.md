# RDV requests

The RDV inbox reads `public.appointment_requests` through the authenticated
Worker. Apply `20261205_appointment_requests.sql` before deploying the page.

The page reads the existing columns, including `submitted_at`, patient contact,
requested services and practice details. It does not require `request_payload`
or `received_at`.

Each row must have `team_id` set to the workspace whose members may see it.
Rows with a null `team_id` remain hidden; the migration does not assign them
automatically. Have the trusted existing ingestion workflow set the destination
workspace, and assign older rows only after confirming the correct destination.
Never accept an arbitrary workspace ID from a public browser or expose database
credentials. The migration leaves an existing table's policies and grants
unchanged; review them separately for patient-data access.
