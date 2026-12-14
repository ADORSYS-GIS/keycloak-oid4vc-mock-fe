import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DyouAddButton } from '../components/dashboard/dyou/DyouAddButton';

describe('DyouAddButton', () => {
  it('renders a button and forwards clicks', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<DyouAddButton locale="en" label="Add to d-you Wallet" onClick={onClick} />);

    await user.click(screen.getByRole('button', { name: 'Add to d-you Wallet' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('renders a link and blocks navigation when disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <DyouAddButton
        locale="de"
        label="Hinzufügen zu d-you Wallet"
        href="openid-credential-offer://offer"
        disabled
        onClick={onClick}
      />
    );

    const link = screen.getByRole('link', { name: 'Hinzufügen zu d-you Wallet' });
    expect(link).toHaveAttribute('aria-disabled', 'true');
    await user.click(link);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('opens the href path when enabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <DyouAddButton
        locale="en"
        label="Add to d-you Wallet"
        href="openid-credential-offer://offer"
        onClick={onClick}
      />
    );

    await user.click(screen.getByRole('link', { name: 'Add to d-you Wallet' }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
