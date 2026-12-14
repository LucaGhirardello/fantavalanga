// Adds a person as internal TestFlight tester of the app (Luca, 02/12: Chiara tests on
// her iPhone, Luca has none). Internal testers must be App Store Connect users, so:
//   1. if the person is not a user yet, invites them with the Marketing role and access
//      to this app only (Apple sends them an email to accept);
//   2. adds them to the internal group "Team (Expo)" (TestFlight sends the invite email);
//      this works only once they have accepted step 1: run it again after that.
// Run again any time: what is already done is skipped.
// Env: TESTER_EMAIL, TESTER_NAME ("First Last"), EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID,
// EXPO_ASC_ISSUER_ID. The email is never printed.
import { asc, findApp } from './asc-api.mjs';

const email = process.env.TESTER_EMAIL?.trim().toLowerCase();
const [firstName, ...rest] = (process.env.TESTER_NAME ?? '').trim().split(/\s+/);
const lastName = rest.join(' ');
if (!email || !firstName || !lastName) throw new Error('TESTER_EMAIL and TESTER_NAME ("First Last") are required');
const GROUP = 'Team (Expo)';

const app = await findApp();
if (!app) throw new Error('No app on App Store Connect for this bundle identifier');
const q = encodeURIComponent(email);

// 1. App Store Connect user (or pending invitation).
const users = await asc('GET', `/v1/users?filter[username]=${q}&fields[users]=roles&limit=1`);
let isUser = users.data.length > 0;
if (isUser) {
  console.log(`${firstName} is an App Store Connect user (roles: ${users.data[0].attributes.roles.join(', ')})`);
} else {
  const invites = await asc('GET', `/v1/userInvitations?filter[email]=${q}&fields[userInvitations]=roles,expirationDate&limit=1`);
  // Apple keeps an expired invitation listed: delete it, so a new one is sent below.
  if (invites.data.length && new Date(invites.data[0].attributes.expirationDate) < new Date()) {
    await asc('DELETE', `/v1/userInvitations/${invites.data[0].id}`);
    console.log(`${firstName}'s invitation had expired on ${invites.data[0].attributes.expirationDate}: deleted, sending a new one`);
    invites.data = [];
  }
  if (invites.data.length) {
    console.log(`${firstName} is invited (roles: ${invites.data[0].attributes.roles.join(', ')}, invitation expires ${invites.data[0].attributes.expirationDate}): waiting for acceptance`);
  } else {
    await asc('POST', '/v1/userInvitations', {
      data: {
        type: 'userInvitations',
        attributes: { email, firstName, lastName, roles: ['MARKETING'], allAppsVisible: false, provisioningAllowed: false },
        relationships: { visibleApps: { data: [{ type: 'apps', id: app.id }] } },
      },
    });
    console.log(`Invitation sent to ${firstName}: role Marketing, app ${app.attributes.name} only. Apple emails it; accept it, then run this again.`);
  }
}

// 2. Internal TestFlight group.
const groups = await asc('GET', `/v1/apps/${app.id}/betaGroups?fields[betaGroups]=name,isInternalGroup&limit=20`);
const group = groups.data.find((g) => g.attributes.name === GROUP && g.attributes.isInternalGroup);
if (!group) throw new Error(`No internal TestFlight group "${GROUP}"`);

const testers = await asc('GET', `/v1/betaTesters?filter[email]=${q}&filter[apps]=${app.id}&include=betaGroups&fields[betaTesters]=state,betaGroups&limit=1`);
const tester = testers.data[0];
if (tester?.relationships?.betaGroups?.data?.some((g) => g.id === group.id)) {
  console.log(`${firstName} is already a tester in "${GROUP}" (state: ${tester.attributes.state ?? '?'})`);
} else if (!isUser) {
  console.log(`Tester in "${GROUP}": not yet, possible only after the App Store Connect invitation is accepted.`);
} else {
  try {
    await asc('POST', '/v1/betaTesters', {
      data: {
        type: 'betaTesters',
        attributes: { email, firstName, lastName },
        relationships: { betaGroups: { data: [{ type: 'betaGroups', id: group.id }] } },
      },
    });
    console.log(`${firstName} added as tester in "${GROUP}": TestFlight emails the invitation.`);
  } catch (e) {
    console.log(`Could not add ${firstName} to "${GROUP}": ${String(e.message).replaceAll(email, '<email>')}`);
    process.exitCode = 1;
  }
}
