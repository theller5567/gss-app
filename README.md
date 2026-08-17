# GSS Agent Launch Intake

Static intake app for Guided Senior Solutions agent website setup and A2P compliance preparation.

## Local Development

```bash
npm run dev
```

Open `http://localhost:5173/`.

## Validation

```bash
npm run build
```

The build checks JavaScript syntax and validates `field-help.json`.

## Netlify

This app is configured with `netlify.toml`.

Netlify build settings:

- Build command: `npm run build && mkdir -p dist && cp index.html styles.css app.js field-help.json dist/`
- Publish directory: `dist`

## App Files

- `index.html`: form structure and review layout
- `styles.css`: branding and responsive styling
- `app.js`: form state, required-field review, packet export, and helper behavior
- `field-help.json`: editable field helper copy
- `netlify.toml`: Netlify deploy configuration
