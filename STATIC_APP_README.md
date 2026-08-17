# GSS Agent Website + A2P Intake App

Run `npm run dev`, then open `http://localhost:5173/` in a browser.

The app:

- Uses a shared agent record to connect the agent to both forms.
- Separates new agent website intake from A2P compliance intake.
- Saves drafts in the browser with local storage.
- Tracks required-field completion.
- Generates a launch packet summary.
- Copies the summary to the clipboard.
- Downloads the form data as JSON.
- Prints the packet for review.
- Loads field helper copy from `field-help.json`.

The app is intentionally local/static for the first version. A later version can add a backend submission destination such as GHL webhook, Google Sheet, Airtable, or CRM API once the intake fields are approved.

Use the local server instead of opening `index.html` directly so the browser can load `field-help.json`.
