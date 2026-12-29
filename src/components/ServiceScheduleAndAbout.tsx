import { Download, Pencil, Share2 } from 'lucide-react';
import {
  buildSectionShareUrl,
  createImageSharePayload,
  getImageDownloadUrl,
  triggerFileDownload,
} from '../lib/shareUtils';
import type { SharePayload } from '../lib/shareUtils';
import { CHURCH_LOGO_URL, SANCTUARY_IMAGES } from '../lib/videoUtils';
import type { ServiceScheduleItem, SiteConfig } from '../types/media';

interface ServiceScheduleAndAboutProps {
  siteConfig: SiteConfig;
  services: ServiceScheduleItem[];
  isAdmin: boolean;
  onOpenEditSchedule: () => void;
  onOpenEditSite: () => void;
  onShare: (payload: SharePayload) => void;
}

export function ServiceScheduleAndAbout({
  siteConfig,
  services,
  isAdmin,
  onOpenEditSchedule,
  onOpenEditSite,
  onShare,
}: ServiceScheduleAndAboutProps) {
  const handleShareSchedule = () => {
    const summary = services.map((s) => `${s.day}: ${s.time}`).join(' | ');
    onShare({
      kind: 'schedule',
      title: 'FGCK Shiloh Nakuru Service Times',
      text: `Join us for worship at FGCK Shiloh Nakuru — ${summary}`,
      url: buildSectionShareUrl('#schedule'),
      imageUrl: SANCTUARY_IMAGES.hero,
    });
  };

  return (
    <>
      {/* Service Times Section */}
      <section
        id="schedule"
        className="py-16 sm:py-20 bg-gradient-to-br from-white via-[#F0F9FF] to-[#DBEAFE]/90 border-b border-sky-200/80"
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-4 space-y-4">
              <p className="text-xs font-semibold tracking-widest uppercase text-blue-700">
                Weekly Gatherings
              </p>
              <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0B1F44]">
                Join Us in Nakuru
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Whether you are worshipping with us in person at Shiloh Sanctuary or streaming our
                latest messages online, you are warmly welcome in our fellowship.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleShareSchedule}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-blue-800 bg-white hover:bg-blue-50 border border-blue-200 rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                  <span>Share Schedule</span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenEditSchedule}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit Service Times</span>
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-8 bg-white/90 backdrop-blur-sm border border-sky-200/90 rounded-2xl shadow-sm px-6 divide-y divide-blue-100">
              {services.map((service) => (
                <div
                  key={service.id}
                  className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-baseline"
                >
                  <h3 className="sm:col-span-4 font-display text-lg font-medium text-[#0B1F44]">
                    {service.day}
                  </h3>
                  <p className="sm:col-span-4 text-sm font-semibold text-blue-700 tabular-nums">
                    {service.time}
                  </p>
                  <p className="sm:col-span-4 text-sm text-slate-600">{service.focus}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section
        id="about"
        className="relative overflow-hidden py-16 sm:py-20 bg-gradient-to-br from-[#0F2C67] via-[#1D4ED8] to-[#0284C7] text-white"
      >
        <div
          className="pointer-events-none absolute -top-24 right-0 w-96 h-96 rounded-full bg-cyan-300/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-0 w-80 h-80 rounded-full bg-sky-300/15 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6">
              <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-white border-2 border-white/40 shadow-xl group">
                <img
                  src={SANCTUARY_IMAGES.worship}
                  alt="FGCK Shiloh Nakuru Praise and Worship Ministry"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-3 right-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const dl = getImageDownloadUrl(
                        SANCTUARY_IMAGES.worship,
                        'FGCK Shiloh Praise and Worship'
                      );
                      triggerFileDownload(dl.url, dl.filename);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B1F44] bg-white/95 hover:bg-blue-700 hover:text-white rounded-lg shadow-sm transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Save Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onShare(
                        createImageSharePayload(
                          'FGCK Shiloh Praise & Worship Ministry',
                          SANCTUARY_IMAGES.worship,
                          'Worship and media ministry serving the congregation at FGCK Shiloh Nakuru.'
                        )
                      )
                    }
                    aria-label="Share worship ministry photo"
                    className="inline-flex items-center justify-center w-8 h-8 text-[#0B1F44] bg-white/95 hover:bg-blue-700 hover:text-white rounded-lg shadow-sm transition-colors cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-sky-100/90 mt-2.5 italic">
                Worship and media ministry serving the congregation at FGCK Shiloh Nakuru.
              </p>
            </div>

            <div className="lg:col-span-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-3">
                  <img
                    src={CHURCH_LOGO_URL}
                    alt="FGCK Shiloh Worship Centre emblem"
                    className="w-12 h-12 rounded-full bg-white p-0.5 object-contain border border-white/60 shadow-sm shrink-0"
                  />
                  <p className="text-xs font-semibold tracking-widest uppercase text-sky-200">
                    About Our Church
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onShare({
                        kind: 'site',
                        title: siteConfig.aboutTitle,
                        text: siteConfig.aboutBody1,
                        url: buildSectionShareUrl('#about'),
                        imageUrl: SANCTUARY_IMAGES.worship,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-white/15 hover:bg-white/25 border border-white/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-sm"
                  >
                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Share</span>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={onOpenEditSite}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B1F44] bg-white hover:bg-sky-50 border border-white/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit About Text</span>
                    </button>
                  )}
                </div>
              </div>

              <h2
                className="font-display text-3xl font-semibold tracking-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                {siteConfig.aboutTitle}
              </h2>
              <p className="text-base text-sky-50 leading-relaxed whitespace-pre-line">
                {siteConfig.aboutBody1}
              </p>
              {siteConfig.aboutBody2 && (
                <p className="text-sm text-sky-100/90 leading-relaxed whitespace-pre-line">
                  {siteConfig.aboutBody2}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
