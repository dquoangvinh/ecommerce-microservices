import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NewsletterSection } from '../newsletter/newsletter-section';

describe('NewsletterSection', () => {
  it('renders with default title and description', () => {
    render(<NewsletterSection />);

    expect(screen.getByText('Đăng ký nhận tin')).toBeInTheDocument();
    expect(
      screen.getByText(/Nhận thông tin khuyến mãi/)
    ).toBeInTheDocument();
  });

  it('renders with custom title and description', () => {
    render(
      <NewsletterSection
        title="Custom Title"
        description="Custom Description"
      />
    );

    expect(screen.getByText('Custom Title')).toBeInTheDocument();
    expect(screen.getByText('Custom Description')).toBeInTheDocument();
  });

  it('renders email input field', () => {
    render(<NewsletterSection />);

    expect(
      screen.getByPlaceholderText('Nhập email của bạn')
    ).toBeInTheDocument();
  });

  it('renders submit button', () => {
    render(<NewsletterSection />);

    expect(screen.getByRole('button', { name: /Đăng ký/i })).toBeInTheDocument();
  });

  it('shows validation error for empty email', async () => {
    const user = userEvent.setup();
    render(<NewsletterSection />);

    const submitButton = screen.getByRole('button', { name: /Đăng ký/i });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Vui lòng nhập email')).toBeInTheDocument();
    });
  });

  it('shows validation error for invalid email', async () => {
    const user = userEvent.setup();
    render(<NewsletterSection />);

    const emailInput = screen.getByPlaceholderText('Nhập email của bạn');
    await user.type(emailInput, 'invalid-email');

    const submitButton = screen.getByRole('button', { name: /Đăng ký/i });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Email không hợp lệ')).toBeInTheDocument();
    });
  });

  it('calls onSubmit with valid email', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();

    render(<NewsletterSection onSubmit={onSubmit} />);

    const emailInput = screen.getByPlaceholderText('Nhập email của bạn');
    await user.type(emailInput, 'test@example.com');

    const submitButton = screen.getByRole('button', { name: /Đăng ký/i });
    await user.click(submitButton);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith('test@example.com');
    });
  });

  it('shows success message after successful submission', async () => {
    const user = userEvent.setup();
    render(<NewsletterSection />);

    const emailInput = screen.getByPlaceholderText('Nhập email của bạn');
    await user.type(emailInput, 'test@example.com');

    const submitButton = screen.getByRole('button', { name: /Đăng ký/i });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Đăng ký thành công!')).toBeInTheDocument();
    });
  });

  it('shows loading state during submission', async () => {
    const onSubmit = jest.fn(
      () => new Promise((resolve) => setTimeout(resolve, 1000))
    );
    const user = userEvent.setup();

    render(<NewsletterSection onSubmit={onSubmit} />);

    const emailInput = screen.getByPlaceholderText('Nhập email của bạn');
    await user.type(emailInput, 'test@example.com');

    const submitButton = screen.getByRole('button', { name: /Đăng ký/i });
    await user.click(submitButton);

    expect(screen.getByText('Đang gửi...')).toBeInTheDocument();
  });

  it('has honeypot field for spam protection', () => {
    render(<NewsletterSection />);

    // Honeypot field should be hidden
    const honeypotInput = document.querySelector('input[name="website"]');
    expect(honeypotInput).toBeInTheDocument();
    expect(honeypotInput).toHaveClass('hidden');
  });

  it('silently fails when honeypot is filled (bot detection)', async () => {
    const onSubmit = jest.fn();
    const user = userEvent.setup();

    render(<NewsletterSection onSubmit={onSubmit} />);

    const emailInput = screen.getByPlaceholderText('Nhập email của bạn');
    await user.type(emailInput, 'test@example.com');

    // Fill honeypot field (simulating a bot)
    const honeypotInput = document.querySelector(
      'input[name="website"]'
    ) as HTMLInputElement;
    fireEvent.change(honeypotInput, { target: { value: 'spam-bot.com' } });

    const submitButton = screen.getByRole('button', { name: /Đăng ký/i });
    await user.click(submitButton);

    // Should show success but not call onSubmit
    await waitFor(() => {
      expect(screen.getByText('Đăng ký thành công!')).toBeInTheDocument();
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows privacy note', () => {
    render(<NewsletterSection />);

    expect(
      screen.getByText(/Chúng tôi cam kết bảo mật thông tin/)
    ).toBeInTheDocument();
  });

  it('hides privacy note after successful submission', async () => {
    const user = userEvent.setup();
    render(<NewsletterSection />);

    const emailInput = screen.getByPlaceholderText('Nhập email của bạn');
    await user.type(emailInput, 'test@example.com');

    const submitButton = screen.getByRole('button', { name: /Đăng ký/i });
    await user.click(submitButton);

    await waitFor(() => {
      expect(
        screen.queryByText(/Chúng tôi cam kết bảo mật thông tin/)
      ).not.toBeInTheDocument();
    });
  });

  it('has proper accessibility attributes', () => {
    render(<NewsletterSection />);

    const section = screen.getByRole('region', { name: /Đăng ký nhận tin/i });
    expect(section).toBeInTheDocument();
  });
});
