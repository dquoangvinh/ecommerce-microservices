import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service | MyEcommerce',
  description: 'Terms of Service for MyEcommerce - Read our terms and conditions.',
};

export default function TermsOfServicePage() {
  return (
    <div className="container mx-auto max-w-4xl py-12 px-4">
      <h1 className="text-3xl font-bold mb-8">Terms of Service</h1>

      <div className="prose prose-slate dark:prose-invert max-w-none space-y-6">
        <p className="text-muted-foreground">
          Last updated: January 4, 2026
        </p>

        <section>
          <h2 className="text-xl font-semibold mt-8 mb-4">1. Acceptance of Terms</h2>
          <p>
            By accessing and using this service, you accept and agree to be bound by the terms
            and provision of this agreement.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-8 mb-4">2. Use of Service</h2>
          <p>
            You agree to use this service only for lawful purposes and in accordance with these Terms.
            You agree not to:
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Use the service in any way that violates applicable laws</li>
            <li>Attempt to gain unauthorized access to any part of the service</li>
            <li>Interfere with or disrupt the service</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-8 mb-4">3. User Accounts</h2>
          <p>
            When you create an account, you must provide accurate and complete information.
            You are responsible for maintaining the security of your account.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-8 mb-4">4. Intellectual Property</h2>
          <p>
            The service and its original content, features, and functionality are owned by
            MyEcommerce and are protected by international copyright laws.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-8 mb-4">5. Limitation of Liability</h2>
          <p>
            In no event shall MyEcommerce be liable for any indirect, incidental, special,
            consequential or punitive damages arising out of your use of the service.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-8 mb-4">6. Changes to Terms</h2>
          <p>
            We reserve the right to modify these terms at any time. We will notify users of
            any material changes by posting the new terms on this page.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-8 mb-4">7. Contact Us</h2>
          <p>
            If you have any questions about these Terms, please contact us at:
          </p>
          <p className="font-medium">legal@myecommerce.com</p>
        </section>
      </div>
    </div>
  );
}
