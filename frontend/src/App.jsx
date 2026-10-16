import { useEffect, useState } from 'react';
import client from './api/client';

export default function App() {
  const [status, setStatus] = useState('loading...');

  useEffect(() => {
    client.get('/ping')
      .then((res) => setStatus(res.data.message))
      .catch((err) => setStatus('ERROR: ' + err.message));
  }, []);

  return <h1>API status: {status}</h1>;
}