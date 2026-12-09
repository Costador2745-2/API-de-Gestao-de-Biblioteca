import React from 'react';
export default function Spinner({ label = 'A carregar...' }) {
  return <div className="loading"><span className="spinner" aria-hidden="true" />{label}</div>;
}
