import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.API_BASE_URL;
const TOKEN = __ENV.JWT_ACCESS_TOKEN || '';

export const options = {
  stages: [
    { duration: '20s', target: 20 },
    { duration: '40s', target: 50 },
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.02'],
  },
};

export default function () {
  if (!BASE) {
    throw new Error('Set API_BASE_URL env var before running k6.');
  }

  const feedRes = http.get(`${BASE}/api/v1/listings/?area=Githurai%2044&fresh_only=true`);
  check(feedRes, { 'feed 200': (r) => r.status === 200 });

  if (TOKEN) {
    const headers = {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    };
    const chatRes = http.get(`${BASE}/api/v1/chat/threads/`, { headers });
    check(chatRes, { 'chat 200': (r) => r.status === 200 });

    const bookingsRes = http.get(`${BASE}/api/v1/bookings/`, { headers });
    check(bookingsRes, { 'bookings 200': (r) => r.status === 200 });
  }

  sleep(0.5);
}
