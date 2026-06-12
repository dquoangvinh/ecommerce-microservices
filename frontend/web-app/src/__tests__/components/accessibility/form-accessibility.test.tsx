/**
 * Unit tests for form accessibility components
 *
 * Tests WCAG compliance for:
 * - Label associations
 * - Error messaging
 * - ARIA attributes
 * - Required field indicators
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  FormField,
  FormLabel,
  FormDescription,
  FormError,
  FormFieldset,
  FormErrorSummary,
  FormSuccess,
  AccessibleInput,
  AccessibleTextarea,
  AccessibleSelect,
  CharacterCounter,
  PasswordStrength,
  useFormInputProps,
} from '@/components/accessibility/form-accessibility';

describe('FormField', () => {
  it('should provide context to children', () => {
    render(
      <FormField name="email" error="Invalid email">
        <FormLabel>Email</FormLabel>
        <AccessibleInput />
        <FormError />
      </FormField>
    );

    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('id', 'field-email');
    expect(input).toHaveAttribute('name', 'email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('should use custom id when provided', () => {
    render(
      <FormField id="custom-id" name="username">
        <AccessibleInput />
      </FormField>
    );

    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('id', 'custom-id');
  });

  it('should mark field as required', () => {
    render(
      <FormField name="required-field" required>
        <AccessibleInput />
      </FormField>
    );

    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(input).toHaveAttribute('required');
  });

  it('should add data attributes for styling', () => {
    const { container } = render(
      <FormField name="test" error="Has error">
        <AccessibleInput />
      </FormField>
    );

    const fieldDiv = container.querySelector('[data-field-name="test"]');
    expect(fieldDiv).toHaveAttribute('data-field-error', 'true');
  });
});

describe('FormLabel', () => {
  it('should associate with input via htmlFor', () => {
    render(
      <FormField name="username">
        <FormLabel>Username</FormLabel>
        <AccessibleInput />
      </FormField>
    );

    const label = screen.getByText('Username');
    expect(label).toHaveAttribute('for', 'field-username');
  });

  it('should show required indicator', () => {
    render(
      <FormField name="required" required>
        <FormLabel>Required Field</FormLabel>
        <AccessibleInput />
      </FormField>
    );

    // Visual asterisk
    const asterisk = screen.getByText('*');
    expect(asterisk).toHaveAttribute('aria-hidden', 'true');

    // Screen reader text
    const srText = screen.getByText('(bắt buộc)');
    expect(srText).toHaveClass('sr-only');
  });

  it('should hide required indicator when showRequired is false', () => {
    render(
      <FormField name="required" required>
        <FormLabel showRequired={false}>Optional Label</FormLabel>
        <AccessibleInput />
      </FormField>
    );

    expect(screen.queryByText('*')).not.toBeInTheDocument();
  });
});

describe('FormDescription', () => {
  it('should have correct id for aria-describedby', () => {
    render(
      <FormField name="bio" description="Tell us about yourself">
        <FormDescription>Tell us about yourself</FormDescription>
        <AccessibleTextarea />
      </FormField>
    );

    const description = screen.getByText('Tell us about yourself');
    expect(description).toHaveAttribute('id', 'field-bio-description');

    const textarea = screen.getByRole('textbox');
    expect(textarea).toHaveAttribute('aria-describedby', expect.stringContaining('field-bio-description'));
  });
});

describe('FormError', () => {
  it('should display error message from context', () => {
    render(
      <FormField name="email" error="Invalid email format">
        <AccessibleInput />
        <FormError />
      </FormField>
    );

    const error = screen.getByRole('alert');
    expect(error).toHaveTextContent('Invalid email format');
    expect(error).toHaveAttribute('id', 'field-email-error');
  });

  it('should display custom children over context error', () => {
    render(
      <FormField name="email" error="Context error">
        <AccessibleInput />
        <FormError>Custom error message</FormError>
      </FormField>
    );

    expect(screen.getByText('Custom error message')).toBeInTheDocument();
  });

  it('should not render when no error', () => {
    render(
      <FormField name="valid">
        <AccessibleInput />
        <FormError />
      </FormField>
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('should have polite aria-live', () => {
    render(
      <FormField name="email" error="Error">
        <FormError />
      </FormField>
    );

    const error = screen.getByRole('alert');
    expect(error).toHaveAttribute('aria-live', 'polite');
  });
});

describe('AccessibleInput', () => {
  it('should render with ARIA attributes', () => {
    render(
      <FormField name="test" description="Help text" error="Error">
        <FormDescription>Help text</FormDescription>
        <AccessibleInput />
        <FormError />
      </FormField>
    );

    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('aria-describedby', 'field-test-description field-test-error');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('should have error styling when invalid', () => {
    render(
      <FormField name="invalid" error="Error">
        <AccessibleInput />
      </FormField>
    );

    const input = screen.getByRole('textbox');
    expect(input).toHaveClass('border-destructive');
  });
});

describe('AccessibleTextarea', () => {
  it('should render with correct attributes', () => {
    render(
      <FormField name="message" required>
        <AccessibleTextarea />
      </FormField>
    );

    const textarea = screen.getByRole('textbox');
    expect(textarea).toHaveAttribute('name', 'message');
    expect(textarea).toHaveAttribute('required');
  });
});

describe('AccessibleSelect', () => {
  it('should render with options', () => {
    render(
      <FormField name="country">
        <AccessibleSelect>
          <option value="">Select country</option>
          <option value="vn">Vietnam</option>
          <option value="us">USA</option>
        </AccessibleSelect>
      </FormField>
    );

    const select = screen.getByRole('combobox');
    expect(select).toHaveAttribute('name', 'country');
    expect(screen.getByText('Vietnam')).toBeInTheDocument();
  });
});

describe('FormFieldset', () => {
  it('should render with legend', () => {
    render(
      <FormFieldset legend="Personal Information">
        <p>Form fields here</p>
      </FormFieldset>
    );

    const fieldset = screen.getByRole('group');
    expect(fieldset).toBeInTheDocument();
    expect(screen.getByText('Personal Information')).toBeInTheDocument();
  });

  it('should hide legend visually when legendHidden is true', () => {
    render(
      <FormFieldset legend="Hidden Legend" legendHidden>
        <p>Content</p>
      </FormFieldset>
    );

    const legend = screen.getByText('Hidden Legend');
    expect(legend).toHaveClass('sr-only');
  });
});

describe('FormErrorSummary', () => {
  it('should display all errors', () => {
    const errors = {
      email: 'Email is required',
      password: 'Password is too short',
      name: undefined, // Should be filtered out
    };

    render(<FormErrorSummary errors={errors} />);

    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is too short')).toBeInTheDocument();
  });

  it('should not render when no errors', () => {
    render(<FormErrorSummary errors={{}} />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('should have assertive aria-live', () => {
    render(<FormErrorSummary errors={{ field: 'Error' }} />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('aria-live', 'assertive');
  });

  it('should render links to fields', () => {
    render(<FormErrorSummary errors={{ email: 'Email error' }} />);

    const link = screen.getByRole('link', { name: 'Email error' });
    expect(link).toHaveAttribute('href', '#field-email');
  });
});

describe('FormSuccess', () => {
  it('should display success message', () => {
    render(<FormSuccess message="Form submitted successfully!" />);

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Form submitted successfully!');
    expect(status).toHaveAttribute('aria-live', 'polite');
  });

  it('should not render when message is empty', () => {
    render(<FormSuccess message="" />);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('CharacterCounter', () => {
  it('should display current and max count', () => {
    render(<CharacterCounter current={50} max={200} />);

    expect(screen.getByText('50/200')).toBeInTheDocument();
  });

  it('should indicate when near limit', () => {
    const { container } = render(<CharacterCounter current={185} max={200} />);

    // Should have warning color class when < 20 remaining
    const counter = container.querySelector('span');
    expect(counter).toHaveClass('text-yellow-600');
  });

  it('should indicate when over limit', () => {
    const { container } = render(<CharacterCounter current={210} max={200} />);

    const counter = container.querySelector('span');
    expect(counter).toHaveClass('text-destructive');
  });

  it('should have screen reader text', () => {
    render(<CharacterCounter current={50} max={200} />);

    expect(screen.getByText('Còn lại 150 ký tự')).toBeInTheDocument();
  });
});

describe('PasswordStrength', () => {
  it('should not render when password is empty', () => {
    const { container } = render(<PasswordStrength password="" />);

    expect(container.firstChild).toBeNull();
  });

  it('should show weak strength for short password', () => {
    render(<PasswordStrength password="abc" />);

    // Should show some strength indicator
    expect(screen.getByText('Độ mạnh mật khẩu')).toBeInTheDocument();
  });

  it('should show strong strength for complex password', () => {
    render(<PasswordStrength password="MyP@ssw0rd123!" />);

    // Complex password with uppercase, lowercase, numbers, special chars
    const strengthLabel = screen.getByText(/Mạnh|Rất mạnh/);
    expect(strengthLabel).toBeInTheDocument();
  });

  it('should have accessible progressbar', () => {
    render(<PasswordStrength password="test123" />);

    const progressbar = screen.getByRole('progressbar');
    expect(progressbar).toHaveAttribute('aria-valuemin', '0');
    expect(progressbar).toHaveAttribute('aria-valuemax', '100');
    expect(progressbar).toHaveAttribute('aria-label');
  });
});
