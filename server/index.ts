import { createApp } from './http';
const port = Number(process.env.PORT || 4173);
createApp().listen(port, '0.0.0.0', () =>
  console.log('Styling Stormbreakers listening on port ' + port),
);
