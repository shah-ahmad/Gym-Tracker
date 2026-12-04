// Tests for the API layer: request(), ApiError kinds, the 401 hook, error
// messages, and the URLs/bodies the service functions send. fetch and
// localStorage are replaced with small fakes, so no backend is needed.
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const calls = [];
let respond = () => new Response('null', { status: 200 });
globalThis.fetch = async (url, options) => {
  calls.push({ url, ...options, body: options.body === undefined ? undefined : JSON.parse(options.body) });
  return respond(url, options);
};
const json = (status, body) => () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const { api, request, ApiError, setToken, getToken, onUnauthorized, API_BASE_URL } = await import('../src/services/api.js');
const { describeError, validationMessages, isNotFound } = await import('../src/services/errors.js');
const workouts = await import('../src/services/workouts.js');
const gym = await import('../src/services/gym.js');
const { parseKg } = await import('../src/services/weight.js');
const { parseMl } = await import('../src/services/water.js');

test.beforeEach(() => { calls.length = 0; store.clear(); onUnauthorized(null); respond = json(200, null); });

test('base URL falls back to localhost:8000 without VITE_API_URL', () => {
  assert.equal(API_BASE_URL, 'http://localhost:8000');
});

test('GET returns parsed JSON and sends the bearer token', async () => {
  setToken('abc.def.ghi');
  respond = json(200, [{ id: 1 }]);
  assert.deepEqual(await api.get('/api/workouts'), [{ id: 1 }]);
  assert.equal(calls[0].url, 'http://localhost:8000/api/workouts');
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].headers.Authorization, 'Bearer abc.def.ghi');
  assert.equal(calls[0].headers['Content-Type'], undefined);
});

test('auth: false leaves the token out; POST sends JSON', async () => {
  setToken('tok');
  await api.post('/api/auth/login', { email: 'a@b.co', password: 'x' }, { auth: false });
  assert.equal(calls[0].headers.Authorization, undefined);
  assert.equal(calls[0].headers['Content-Type'], 'application/json');
  assert.deepEqual(calls[0].body, { email: 'a@b.co', password: 'x' });
});

test('204 No Content resolves to null', async () => {
  respond = () => new Response(null, { status: 204 });
  assert.equal(await api.delete('/api/workouts/1'), null);
});

test('HTTP errors become ApiError with status, detail and data', async () => {
  respond = json(400, { detail: 'Workout is already completed' });
  await assert.rejects(api.post('/api/workouts/1/complete', {}), (e) => e instanceof ApiError && e.kind === 'http' && e.status === 400 && e.message === 'Workout is already completed');
});

test('unreachable backend becomes a "network" ApiError', async () => {
  respond = () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(api.get('/api/workouts'), (e) => e instanceof ApiError && e.kind === 'network' && e.status === 0);
});

test('slow backend becomes a "timeout" ApiError', async () => {
  respond = (url, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))));
  await assert.rejects(request('/api/workouts', { timeout: 20 }), (e) => e instanceof ApiError && e.kind === 'timeout');
});

test('401 with a token calls the unauthorized handler; without a token it does not', async () => {
  const seen = [];
  onUnauthorized((e) => seen.push(e.status));
  respond = json(401, { detail: 'Could not validate credentials' });
  setToken('expired');
  await assert.rejects(api.get('/api/users/me'));
  assert.deepEqual(seen, [401]);
  setToken(null);
  await assert.rejects(api.post('/api/auth/login', {}, { auth: false }));
  assert.deepEqual(seen, [401]);
  assert.equal(getToken(), null);
});

test('describeError gives a plain message for each kind of failure', () => {
  assert.match(describeError(new ApiError(0, '', null, 'network')), /Could not reach the server at http:\/\/localhost:8000/);
  assert.match(describeError(new ApiError(0, '', null, 'timeout')), /took too long/);
  assert.match(describeError(new ApiError(401, 'x')), /session has ended/);
  assert.match(describeError(new ApiError(404, 'Workout not found')), /no longer exists/);
  assert.match(describeError(new ApiError(500, 'boom')), /server had a problem/);
  assert.equal(describeError(new ApiError(400, 'You are already checked in')), 'You are already checked in');
  const invalid = new ApiError(422, 'Unprocessable', { detail: [{ loc: ['body', 'sets'], msg: 'Input should be greater than 0' }] });
  assert.deepEqual(validationMessages(invalid), ['sets: Input should be greater than 0']);
  assert.match(describeError(invalid), /sets: Input should be greater than 0/);
  assert.equal(isNotFound(new ApiError(404, '')), true);
  assert.equal(isNotFound(new ApiError(500, '')), false);
});

test('workout service builds the expected requests', async () => {
  await workouts.listWorkouts({ status: 'planned', limit: 5, offset: 10 });
  await workouts.completeWorkout(7, 45);
  await workouts.completeWorkout(8);
  await workouts.updateWorkoutExercise(7, 3, { sets: 4 });
  await workouts.workoutHistory(20);
  assert.deepEqual(calls.map((c) => `${c.method} ${c.url.replace(API_BASE_URL, '')}`), [
    'GET /api/workouts?limit=5&offset=10&status=planned',
    'POST /api/workouts/7/complete',
    'POST /api/workouts/8/complete',
    'PUT /api/workouts/7/exercises/3',
    'GET /api/workouts/history?limit=20&offset=0',
  ]);
  assert.deepEqual(calls[1].body, { duration: 45 });
  assert.deepEqual(calls[2].body, {});
});

test('gym service builds the expected requests', async () => {
  await gym.checkIn();
  await gym.weeklyGymStats();
  await gym.gymHistory(10);
  assert.deepEqual(calls.map((c) => `${c.method} ${c.url.replace(API_BASE_URL, '')}`), ['POST /api/gym/check-in', `GET /api/gym/weekly?tz_offset=${new Date().getTimezoneOffset()}`, 'GET /api/gym/history?limit=10']);
});

test('input parsers for weight and water', () => {
  assert.equal(parseKg('72,4'), 72.4);
  assert.equal(parseKg('72.45'), null);
  assert.equal(parseKg('0'), null);
  assert.equal(parseKg('501'), null);
  assert.equal(parseMl('250', { min: 1, max: 5000 }), 250);
  assert.equal(parseMl('2.5', { min: 1, max: 5000 }), null);
  assert.equal(parseMl('6000', { min: 1, max: 5000 }), null);
});
