import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Vitest sans globals : nettoyage explicite du DOM entre les tests.
afterEach(() => cleanup());
