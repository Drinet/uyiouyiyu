import { useState, useEffect, useRef } from 'react';
import { ExternalLink } from 'lucide-react';

export function PortfolioShowcase() {
  const [isVisible, setIsVisible] = useState(false);
  const [posterRotation, setPosterRotation] = useState(-15);
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
          }
        });
      },
      {
        threshold: 0.3,
      }
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => {
      if (sectionRef.current) {
        observer.unobserve(sectionRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isVisible) {
      const interval = setInterval(() => {
        setPosterRotation((prev) => {
          if (prev < 0) {
            return Math.min(prev + 0.5, 0);
          }
          return 0;
        });
      }, 20);

      return () => clearInterval(interval);
    }
  }, [isVisible]);

  return (
    <section
      ref={sectionRef}
      className="py-20 bg-gradient-to-br from-gray-800 via-gray-700 to-gray-800 relative overflow-hidden"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(20,184,166,0.12),transparent_50%)]"></div>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_50%,rgba(251,146,60,0.08),transparent_50%)]"></div>
      <div className="absolute inset-0 bg-gradient-to-r from-teal/5 via-transparent to-orange/5"></div>

      <div className="max-w-[1400px] mx-auto px-6 sm:px-8 lg:px-12 relative z-10">
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 bg-teal/20 text-teal px-4 py-2 rounded-full mb-6 border border-teal/30">
            <span className="text-sm font-semibold">Sites we've made</span>
          </div>
          <h2 className="font-heading font-bold text-4xl sm:text-5xl text-white mb-4">
            Real Projects, Real Results
          </h2>
          <p className="text-xl text-gray-300 max-w-2xl mx-auto">
            Check out some of the websites we've crafted for our clients
          </p>
        </div>

        <div className="max-w-5xl mx-auto perspective-1000">
          <div
            className="relative transition-all duration-1000 ease-out"
            style={{
              transform: isVisible
                ? `rotateY(${posterRotation}deg) scale(1)`
                : 'rotateY(-15deg) scale(0.9)',
              opacity: isVisible ? 1 : 0,
              transformStyle: 'preserve-3d',
            }}
          >
            <div className="relative bg-white rounded-2xl overflow-hidden shadow-2xl border-8 border-white/20 group">
              <div className="absolute inset-0 bg-gradient-to-br from-teal/10 to-orange/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

              <div className="relative p-4">
                <div className="aspect-[16/12] bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center rounded-lg overflow-hidden">
                  <iframe
                    src="https://automark.lt/"
                    className="w-full h-full border-0"
                    title="Automark.lt Website"
                    loading="lazy"
                    sandbox="allow-scripts allow-same-origin"
                  ></iframe>
                </div>

                <div className="absolute inset-4 bg-gradient-to-t from-navy/90 via-navy/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end pointer-events-none rounded-lg">
                  <div className="p-8 w-full">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-heading font-bold text-2xl text-white mb-2">
                          Automark.lt
                        </h3>
                        <p className="text-gray-200">
                          Auto parts & services website
                        </p>
                      </div>
                      <a
                        href="https://automark.lt/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 bg-teal text-white px-6 py-3 rounded-lg font-semibold hover:bg-teal/90 transition-all hover:scale-105 shadow-lg pointer-events-auto"
                      >
                        Visit Site
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 border-t border-gray-100">
                <div className="flex items-center gap-6">
                  <div>
                    <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">
                      Pages
                    </p>
                    <p className="font-semibold text-navy">5</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">
                      Timeline
                    </p>
                    <p className="font-semibold text-navy">4 days</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">
                      Package
                    </p>
                    <p className="font-semibold text-teal">Standard</p>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="absolute -z-10 inset-0 bg-gradient-to-br from-teal/20 to-orange/20 rounded-2xl blur-3xl"
              style={{
                transform: 'translateZ(-50px)',
              }}
            ></div>
          </div>
        </div>

        <div className="text-center mt-16">
          <p className="text-gray-300 mb-6">
            Want to see your project here? Let's make it happen.
          </p>
          <a
            href="/draw"
            className="inline-flex items-center gap-2 bg-gradient-to-r from-orange to-coral text-white px-8 py-4 rounded-lg font-semibold hover:shadow-2xl hover:scale-105 transition-all duration-300"
          >
            Start Your Project
          </a>
        </div>
      </div>
    </section>
  );
}
