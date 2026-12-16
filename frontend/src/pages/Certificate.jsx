import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Printer, FileBadge } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRewards } from '../context/RewardsContext';
import { EmptyState, PageHeader, PageLoader } from '../components/ui';
import { LOGO_URL } from '../components/Layout';
import { formatKg, formatNumber } from '../lib/format';

const PRINT_CSS = `
@media print {
  @page { size: A4 landscape; margin: 0; }
  html, body { background: #fff !important; }
  body * { visibility: hidden; }
  #certificate, #certificate * { visibility: visible; }
  #certificate {
    position: fixed; inset: 0; margin: 0 !important; width: 100vw; height: 100vh; max-width: none !important;
    border-radius: 0 !important; box-shadow: none !important;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
}`;

const Certificate = () => {
  const { user } = useAuth();
  const { summary, refresh } = useRewards();

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!summary) return <PageLoader />;

  const issued = new Date();
  const certificateId = `CM-${String(user?.id ?? 0).padStart(5, '0')}-${issued.getFullYear()}${String(issued.getMonth() + 1).padStart(2, '0')}`;
  const eligible = summary.activeDays >= 1;

  return (
    <>
      <style>{PRINT_CSS}</style>
      <PageHeader
        backTo="/dashboard"
        title="Certificate"
        description="A one-page summary of your climate action on CarbonMitra. Print it or save it as a PDF."
        actions={
          eligible && (
            <button type="button" className="btn-primary" onClick={() => window.print()}>
              <Printer size={16} /> Print or save PDF
            </button>
          )
        }
      />

      {!eligible ? (
        <div className="panel">
          <EmptyState icon={FileBadge} title="Nothing to certify yet" action={<Link to="/log-activity" className="btn-primary">Log an activity</Link>}>
            Your certificate fills in as you log activities and choose lower-carbon options.
          </EmptyState>
        </div>
      ) : (
        <div className="overflow-x-auto pb-4">
          <article
            id="certificate"
            className="relative mx-auto flex aspect-[1.414/1] min-w-[760px] max-w-[980px] flex-col overflow-hidden rounded-panel bg-white shadow-pop"
          >
            {/* Left band */}
            <div className="absolute inset-y-0 left-0 w-[18px] bg-canopy" />
            <div className="absolute inset-y-0 left-[18px] w-[4px] bg-turmeric" />

            <div className="flex flex-1 flex-col px-[72px] py-[52px]">
              <header className="flex items-center justify-between">
                <span className="flex items-center gap-2.5">
                  <img src={LOGO_URL} alt="" className="h-8 w-8" />
                  <span className="font-display text-xl font-semibold text-ink">CarbonMitra</span>
                </span>
                <span className="num text-xs text-muted">{certificateId}</span>
              </header>

              <div className="mt-auto">
                <p className="text-sm text-muted">Certificate of climate action</p>
                <h2 className="mt-2 font-display text-[54px] font-semibold leading-[1.05] text-ink">{user?.username}</h2>
                <p className="mt-5 max-w-[620px] text-[17px] leading-relaxed text-body">
                  has tracked their carbon footprint on {formatNumber(summary.activeDays, 0)} {summary.activeDays === 1 ? 'day' : 'days'} and avoided{' '}
                  <strong className="text-ink">{formatKg(summary.carbonAvoidedKg)} of CO₂e</strong> by choosing lower-carbon ways to travel, eat
                  and power their home.
                </p>
              </div>

              <dl className="mt-10 grid grid-cols-4 border-y border-line">
                {[
                  ['Days logged', formatNumber(summary.activeDays, 0)],
                  ['CO₂e avoided', formatKg(summary.carbonAvoidedKg)],
                  ['Badges earned', `${summary.badgesEarned} of ${summary.badgesTotal}`],
                  ['Level', summary.levelName],
                ].map(([label, value], i) => (
                  <div key={label} className={`py-4 ${i > 0 ? 'border-l border-line pl-5' : ''}`}>
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="num mt-1 font-display text-xl font-semibold text-ink">{value}</dd>
                  </div>
                ))}
              </dl>

              <footer className="mt-auto flex items-end justify-between pt-8 text-xs text-muted">
                <p>
                  Issued {issued.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
                <p className="max-w-[360px] text-right">Based on activities logged by the recipient. CO₂e avoided is measured against a petrol car, a meat-based meal or grid electricity.</p>
              </footer>
            </div>
          </article>
        </div>
      )}
    </>
  );
};

export default Certificate;
