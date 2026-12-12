import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { Shield, AlertTriangle } from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy',
  description: 'How Booth Hub collects, uses and protects personal data.',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      <main className="flex-grow py-12 lg:py-20 relative overflow-hidden bg-gradient-to-b from-[#FFFFFF] via-[#F4F8FE] to-[#EAF3FF]">
        {/* Ambient lighting */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden -z-0">
          <div className="absolute top-10 left-[-5%] w-96 h-96 rounded-full bg-[#0866E8]/[0.05] blur-3xl"></div>
          <div className="absolute bottom-10 right-[-5%] w-96 h-96 rounded-full bg-[#FF625B]/[0.03] blur-3xl"></div>
        </div>

        <div className="container mx-auto px-4 md:px-8 relative z-10 max-w-4xl">

          {/* Header Title */}
          <div className="mb-10 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#0866E8]/10 text-[#0866E8] flex items-center justify-center mb-4">
              <Shield size={28} />
            </div>
            <h1 className="text-3xl md:text-5xl font-extrabold text-[#102E70] mb-4">
              Privacy Policy
            </h1>
            <p className="text-xs sm:text-sm text-[#FF625B] bg-[#FFF1F0] border border-[#FF625B]/20 py-2 px-4 rounded-full inline-flex items-center gap-2 font-medium">
              <AlertTriangle size={15} />
              <span>[Draft for guidance only — the regulatory details must be completed and given final legal approval before official publication]</span>
            </p>
          </div>

          {/* Privacy Document Body */}
          <div className="bg-white p-8 md:p-12 rounded-3xl border border-[#E2E8F0] shadow-sm space-y-10 text-[#102E70] leading-relaxed">

            {/* Introduction */}
            <div className="bg-[#F8FAFC] p-6 rounded-2xl border border-[#E2E8F0]">
              <p className="text-base font-medium text-[#102E70]">
                At Booth Hub we take our users’ privacy and the protection of their personal data seriously. This policy explains what data we may collect when you use the platform, why we process it, who it may be shared with, and the rights you have over it, in line with Saudi Arabia’s Personal Data Protection Law and its implementing regulations.
              </p>
            </div>

            {/* Section 1 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                1. Who this policy applies to
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed">
                This policy applies to everyone who uses or visits the Booth Hub website, its apps and its digital services, whether they are exhibitors, exhibition organizers or visitors browsing the platform.
              </p>
            </div>

            {/* Section 2 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                2. Who is responsible for processing your data
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed">
                The party that runs the platform and processes the data is Booth Hub (بوث هب) <span className="text-[#FF625B] font-semibold">[To be completed: operator details, to be approved before publication]</span>.
              </p>
            </div>

            {/* Section 3 & 4: Data Collected */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                3. Personal data the platform actually collects
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed mb-3">
                The platform collects the data it needs to show exhibitions and to let you book and manage space:
              </p>
              <ul className="list-disc list-inside text-sm text-[#65789A] space-y-1.5 pl-2">
                <li>Account details: full name, email address, phone number, and account type (exhibitor or organizer).</li>
                <li>Login data: credentials and encrypted session tokens.</li>
              </ul>
            </div>

            {/* Section 5 & 6 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                4. Organizer, exhibitor and business data
              </h2>
              <ul className="list-disc list-inside text-sm text-[#65789A] space-y-1.5 pl-2">
                <li>Business or brand details: business name, line of business, and the contact details you register.</li>
                <li>Exhibition and booking data: exhibitions added, booth details, dates, booking requests sent, and their processing status.</li>
              </ul>
            </div>

            {/* Section 7 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                5. Technical data and cookies
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed">
                The platform may automatically collect a limited amount of technical data, such as your browser type and operating system, and uses the cookies needed to keep your session running, remember your browsing preferences and improve performance.
              </p>
            </div>

            {/* Section 8 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                6. Why we process data and on what legal basis
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed mb-2">
                Personal data is processed with the data subject’s consent and where it is needed to provide the platform’s services. The purposes are:
              </p>
              <ul className="list-disc list-inside text-sm text-[#65789A] space-y-1.5 pl-2">
                <li>Managing accounts and providing booth booking services.</li>
                <li>Letting exhibition organizers see the booking requests for their exhibitions and contact the exhibitors.</li>
                <li>Sending updates, service notifications and the newsletter (only if you choose to subscribe).</li>
              </ul>
            </div>

            {/* Section 9 & 10: Integrations */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                7. Data sharing and cloud service providers
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed mb-3">
                We do not sell or rent personal data. Data is shared only as far as needed to run the service:
              </p>
              <ul className="list-disc list-inside text-sm text-[#65789A] space-y-2 pl-2">
                <li>
                  <strong>Exhibition organizers:</strong> when an exhibitor requests a booth at an organizer’s exhibition, the organizer receives the exhibitor details linked to that request so they can coordinate and confirm the booking.
                </li>
                <li>
                  <strong>Technical service providers (Supabase):</strong> Supabase cloud infrastructure is used to host the database and handle sign-in securely.
                </li>
                <li>
                  <strong>AI services (Gemini):</strong> when you use the smart assistant, the text of your question is sent for analysis so the assistant can make recommendations. The model is not given sensitive data that the question does not need.
                </li>
              </ul>
            </div>

            {/* Section 11 & 12 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                8. How we protect data
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed">
                The platform takes appropriate organizational and technical measures to prevent unauthorized access to data and its alteration, disclosure or accidental destruction. Each organizer’s data is kept separate by strict database-level security policies (Row-Level Security).
              </p>
            </div>

            {/* Section 13 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                9. How long we keep data
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed">
                Data is kept while your account is active, and for as long as needed for the purposes it was collected for or to meet legal requirements <span className="text-[#FF625B] font-semibold">[To be completed: retention details, to be approved before publication]</span>.
              </p>
            </div>

            {/* Section 14 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                10. Your rights over your personal data
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed mb-2">
                Under the Saudi Personal Data Protection Law, you have the right to:
              </p>
              <ul className="list-disc list-inside text-sm text-[#65789A] space-y-1.5 pl-2">
                <li>Be told the legal basis and the purpose for collecting your data.</li>
                <li>Access your personal data and ask for a copy of it.</li>
                <li>Ask for inaccurate data to be corrected, or incomplete data to be completed.</li>
                <li>Ask for your data to be destroyed once the purpose of collecting it has ended, as the regulations allow.</li>
              </ul>
            </div>

            {/* Section 15, 16, 17 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                11. Data transfers, policy updates and contact
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed mb-3">
                Any transfer of data outside the Kingdom is subject to the controls and requirements of the Personal Data Protection Law and its regulation on transferring personal data outside the Kingdom.
              </p>
              <p className="text-[#65789A] text-sm leading-relaxed mb-3">
                The platform may update this policy from time to time when needed, and any changes will be posted on this page.
              </p>
              <div className="bg-[#EFF6FF] p-4 rounded-xl border border-[#0866E8]/20">
                <p className="text-sm font-semibold text-[#102E70]">
                  For questions, or to exercise your rights over your personal data:
                </p>
                <p className="text-xs text-[#FF625B] mt-1 font-medium">
                  [To be completed: contact details and channels, to be approved before publication]
                </p>
              </div>
            </div>

          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
}
