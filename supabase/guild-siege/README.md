# Guild siege

The browser uses the existing connected hex arena and sends turn commands to the authorized account endpoint. The server stores the weekly bulletin, castle registrations, frozen roster snapshots, and each battle under separate GuildState keys. The same 15-second turn clock applies to manual actions and timeout automation.

The previous website release remains the production baseline. To prepare the account bundle, run install.py with the current account Edge Function directory and an empty output directory. For unattended progression, configure the protected scheduler documented in schedule.sql. The test fixture operates on a separate local workbook.
