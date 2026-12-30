import { local, credentials } from './local.js';
import { browse } from './browser.js';

await local(async () => browse((await credentials()).accounts));
