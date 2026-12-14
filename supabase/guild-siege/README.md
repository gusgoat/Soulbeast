# Guild siege

The browser uses the existing connected hex arena and sends turn commands to the authorized account endpoint. The server stores the weekly bulletin, castle registrations, frozen roster snapshots, and each battle under separate GuildState keys. The same 15-second turn clock applies to manual actions and timeout automation.

The previous website release remains the production baseline. To prepare the account bundle, run install.py with the current account Edge Function directory and an empty output directory. For unattended progression, configure the protected scheduler documented in schedule.sql. The test fixture operates on a separate local workbook.

Live game pages use the authenticated guild_siege_notice action to check for a registered guard's active front and keep a presence heartbeat. The invitation opens the existing arena over the current page. The same front is announced once per character and browser tab. A guard with no recent heartbeat is played by the server without waiting for the manual clock. Returning players can control their next available turn. Keep the protected weekend scheduler enabled so battles progress with every client offline.
