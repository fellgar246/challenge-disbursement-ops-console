import React from 'react';
import { render, screen } from '@testing-library/react';
import HomePage from './page';

describe('HomePage', () => {
  it('renders the product name and upcoming console message', () => {
    render(<HomePage />);

    expect(screen.getByRole('heading', { name: /disbursement ops console/i })).toBeInTheDocument();
    expect(screen.getByText(/operations ui will be implemented in upcoming blocks/i)).toBeInTheDocument();
    expect(screen.getByText(/shared contract package/i)).toBeInTheDocument();
  });
});
