import { lazy } from 'react';

export default function lazyRoute(loader) {
  const Component = lazy(loader);
  Component.preload = loader;
  return Component;
}
