import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button, Input, Alert, EmptyState } from '@/components/ui';

describe('UI primitives', () => {
  it('renders button label', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('renders input with label and error', () => {
    render(<Input label="Email" error="Email is required" />);
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Email is required');
  });

  it('renders alert content', () => {
    render(<Alert tone="info" title="Notice">Hello</Alert>);
    expect(screen.getByText('Notice')).toBeInTheDocument();
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('renders empty state', () => {
    render(<EmptyState title="No records" description="Nothing yet" />);
    expect(screen.getByText('No records')).toBeInTheDocument();
  });
});
