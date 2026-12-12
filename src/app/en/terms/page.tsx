import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { FileText, AlertTriangle } from 'lucide-react';

export const metadata = {
  title: 'Terms and Conditions',
  description: 'The terms that govern the use of Booth Hub for booking and managing exhibition booths.',
};

export default function TermsPage() {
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
              <FileText size={28} />
            </div>
            <h1 className="text-3xl md:text-5xl font-extrabold text-[#102E70] mb-4">
              Terms and Conditions
            </h1>
            <p className="text-xs sm:text-sm text-[#FF625B] bg-[#FFF1F0] border border-[#FF625B]/20 py-2 px-4 rounded-full inline-flex items-center gap-2 font-medium">
              <AlertTriangle size={15} />
              <span>[Draft for guidance only — requires legal and commercial review and approval before official publication]</span>
            </p>
          </div>

          {/* Terms Document Body */}
          <div className="bg-white p-8 md:p-12 rounded-3xl border border-[#E2E8F0] shadow-sm space-y-10 text-[#102E70] leading-relaxed">

            {/* Introduction */}
            <div className="bg-[#F8FAFC] p-6 rounded-2xl border border-[#E2E8F0]">
              <p className="text-base font-medium text-[#102E70]">
                Welcome to Booth Hub. These terms govern your use of the platform and its services, including browsing exhibitions, creating accounts, managing exhibitions and sending booth booking requests. Please read them carefully before using the platform.
              </p>
            </div>

            {/* Section 1 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                1. Definitions
              </h2>
              <ul className="text-sm text-[#65789A] space-y-2 pl-2">
                <li><strong>Platform:</strong> Booth Hub (بوث هب), available on the web.</li>
                <li><strong>Organizer:</strong> A registered user with organizer permissions who creates and manages exhibitions and allocates booths.</li>
                <li><strong>Exhibitor:</strong> A registered user or business that browses exhibitions and sends requests to book space.</li>
                <li><strong>Booth:</strong> The space allocated to an exhibitor inside the exhibition hall, as shown on the interactive plan.</li>
                <li><strong>Booking request:</strong> The online request an exhibitor sends to book a specific booth at a listed exhibition.</li>
              </ul>
            </div>

            {/* Section 2 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                2. What Booth Hub provides
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed">
                Booth Hub is a digital intermediary. It lets organizers list exhibitions and exhibitors browse them, and connects the two through interactive floor plans and booking request management. The platform is not a party to the actual rental agreement or event, except to the extent set out in its approved policies.
              </p>
            </div>

            {/* Section 3 & 4 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                3. Your account and login details
              </h2>
              <ul className="list-disc list-inside text-sm text-[#65789A] space-y-1.5 pl-2">
                <li>You must give accurate and complete information when you create an account, and keep it up to date if anything changes.</li>
                <li>You are fully responsible for keeping your account details and password confidential, and for all activity carried out through your account.</li>
                <li>You may not use your account for any unauthorized purpose or to impersonate any person or organization.</li>
              </ul>
            </div>

            {/* Section 5 & 6 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                4. Obligations of exhibitors and organizers
              </h2>
              <div className="space-y-3 text-sm text-[#65789A]">
                <p>
                  <strong>Exhibitors must:</strong> stay within their stated line of business, provide the official documents needed to take part when asked, and follow each exhibition’s terms and instructions as set by its organizer.
                </p>
                <p>
                  <strong>Organizers must:</strong> obtain all licenses and approvals required to hold the exhibition from the competent authorities in Saudi Arabia, and provide correct, accurate and up-to-date information about the exhibition and its booth plan.
                </p>
              </div>
            </div>

            {/* Section 7, 8, 9, 10, 11 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                5. Viewing booths, booking requests and approval
              </h2>
              <ul className="list-disc list-inside text-sm text-[#65789A] space-y-1.5 pl-2">
                <li>Booths, their details and their availability are shown on the platform’s interactive plan.</li>
                <li>Sending a booking request means you want to rent the selected booth. The exhibition organizer may accept, reject or amend it under the applicable terms and rules.</li>
                <li>The organizer is fully responsible for the accuracy of the exhibition’s details, setup and spaces.</li>
              </ul>
            </div>

            {/* Section 12, 13, 14: Pricing, Payments, Refund (Clearly marked requiring commercial review) */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                6. Prices, payments, cancellations and refunds
              </h2>
              <div className="space-y-2 text-sm text-[#65789A]">
                <p className="bg-[#FFF1F0] p-4 rounded-xl border border-[#FF625B]/25 text-[#FF625B] font-medium">
                  [Requires commercial and legal review and approval before publication: service fees, commission rates (if any), approved online payment methods, and cancellation and refund rules under the applicable Saudi regulations.]
                </p>
                <p>
                  For now, booth prices and the settlement and reconciliation of payments are arranged directly between the exhibitor and the exhibition organizer, according to each event’s terms.
                </p>
              </div>
            </div>

            {/* Section 15 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                7. The smart assistant and the limits of its recommendations
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed">
                The Booth Hub smart assistant gives recommendations and analysis for guidance only, based on the data available and on AI models. You are responsible for making the final check that an exhibition, its location and its details suit your business before you decide to book.
              </p>
            </div>

            {/* Section 16 & 17 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                8. Intellectual property and prohibited use
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed mb-2">
                All intellectual property rights in the platform, its logo, designs and content belong to Booth Hub. You may not:
              </p>
              <ul className="list-disc list-inside text-sm text-[#65789A] space-y-1.5 pl-2">
                <li>Use the platform in any way that breaks the laws and regulations in force in Saudi Arabia.</li>
                <li>Try to hack the platform, disrupt its security, or gain unauthorized access to its databases.</li>
                <li>Copy or republish the platform’s content or floor plans without prior written consent.</li>
              </ul>
            </div>

            {/* Section 18 & 19 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                9. Account suspension and legal responsibility
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed">
                The platform may suspend or end the access of any user who breaches these terms, or who is found to have given misleading information or carried out activity that breaks the applicable laws and instructions.
              </p>
            </div>

            {/* Section 20, 21, 22 */}
            <div>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#0866E8] rounded-full inline-block"></span>
                10. Governing law, disputes and contact
              </h2>
              <p className="text-[#65789A] text-sm leading-relaxed mb-3">
                These terms are governed by and interpreted under the laws and regulations in force in Saudi Arabia, and the courts of the Kingdom have jurisdiction over any dispute arising from them.
              </p>
              <p className="text-[#65789A] text-sm leading-relaxed mb-3">
                The platform may update these terms from time to time. If you keep using the platform after changes are published, you are taken to have accepted them.
              </p>
              <div className="bg-[#EFF6FF] p-4 rounded-xl border border-[#0866E8]/20">
                <p className="text-sm font-semibold text-[#102E70]">
                  To contact us about these terms or other regulatory questions:
                </p>
                <p className="text-xs text-[#FF625B] mt-1 font-medium">
                  [To be completed: official contact details and channels, to be approved before publication]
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
