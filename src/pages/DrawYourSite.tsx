import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Sparkles, Save } from 'lucide-react';
import { OnboardingModal } from '../components/OnboardingModal';
import { SubmissionSummary } from '../components/SubmissionSummary';
import { AdvancedSketchCanvas } from '../components/AdvancedSketchCanvas';

interface CanvasPage {
  pageNumber: number;
  imageData: string;
  pageName: string;
  layers?: Layer[];
}

interface Layer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  objects: any[];
}

export function DrawYourSite() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialPages = location.state?.canvasPages;

  const [showOnboarding, setShowOnboarding] = useState(true);
  const [showSubmissionSummary, setShowSubmissionSummary] = useState(false);
  const [showHelpPanel, setShowHelpPanel] = useState(false);
  const [pages, setPages] = useState<CanvasPage[]>(
    initialPages && initialPages.length > 0
      ? initialPages
      : [{
          pageNumber: 1,
          imageData: '',
          pageName: 'Front Page',
          layers: [{ id: 'layer-1', name: 'Layer 1', visible: true, locked: false, objects: [] }]
        }]
  );
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  useEffect(() => {
    const hasSeenOnboarding = localStorage.getItem('hasSeenOnboarding');
    if (hasSeenOnboarding) {
      setShowOnboarding(false);
    }
  }, []);

  const handlePagesChange = (updatedPages: CanvasPage[]) => {
    setPages(updatedPages);
    setIsAutoSaving(true);
    setLastSaved(new Date());
    setTimeout(() => setIsAutoSaving(false), 1000);
  };

  const handleDone = () => {
    setShowSubmissionSummary(true);
  };

  const handleConfirmSubmit = () => {
    const pagesWithContent = pages.filter(p => p.imageData);
    const selectedPackage = pagesWithContent.length > 1 ? 'standard' : 'basic';

    navigate('/order', {
      state: {
        canvasPages: pages,
        selectedPackage
      }
    });
  };

  const handleCloseOnboarding = () => {
    setShowOnboarding(false);
    localStorage.setItem('hasSeenOnboarding', 'true');
  };

  const handleShowExample = () => {
    handleCloseOnboarding();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0C0F1A] to-[#1A1F2E] font-body">
      {showOnboarding && (
        <OnboardingModal
          onClose={handleCloseOnboarding}
          onShowExample={handleShowExample}
        />
      )}

      {showSubmissionSummary && (
        <SubmissionSummary
          pages={pages}
          onSubmit={handleConfirmSubmit}
          onCancel={() => setShowSubmissionSummary(false)}
        />
      )}

      <div className="fixed top-0 left-0 right-0 bg-gradient-to-r from-gray-900/95 to-gray-800/95 backdrop-blur-md border-b-2 border-teal/30 z-50 shadow-2xl">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/')}
                className="flex items-center gap-3 hover:opacity-80 transition-opacity"
              >
                <h1 className="font-heading font-bold text-2xl text-white">SiteSprint</h1>
              </button>
              <div className="hidden sm:flex items-center gap-2 text-sm">
                {isAutoSaving ? (
                  <span className="text-teal flex items-center gap-1.5">
                    <Save className="w-4 h-4 animate-pulse" />
                    Saving...
                  </span>
                ) : lastSaved ? (
                  <span className="text-gray-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-green-500"></span>
                    Saved
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="pt-16 pb-8">
        <div className="max-w-7xl mx-auto px-4">
          <div className="mb-4 bg-gray-800/60 backdrop-blur-sm rounded-2xl border border-teal/20 p-4">
            <div className="text-center">
              <p className="text-white text-lg font-semibold">
                <span className="inline-flex items-center gap-2 px-4 py-2 bg-teal/20 rounded-lg text-teal font-bold">Step 1:</span>
                <span className="mx-3 text-gray-400">Draw</span>
                <span className="mx-1 text-gray-600">→</span>
                <span className="inline-flex items-center gap-2 px-4 py-2 bg-gray-700/50 rounded-lg text-gray-300 font-bold mx-3">Step 2:</span>
                <span className="mx-3 text-gray-400">Submit</span>
                <span className="mx-1 text-gray-600">→</span>
                <span className="inline-flex items-center gap-2 px-4 py-2 bg-gray-700/50 rounded-lg text-gray-300 font-bold mx-3">Step 3:</span>
                <span className="mx-3 text-gray-400">We build your site</span>
              </p>
            </div>
          </div>


          <div className="bg-gray-800/50 backdrop-blur-sm rounded-2xl border border-gray-700/50 p-6 mb-4 shadow-xl">
            <AdvancedSketchCanvas
              packageType="standard"
              onPagesChange={handlePagesChange}
              initialPages={pages}
            />
          </div>

          {showHelpPanel && (
            <div className="bg-gray-800/50 backdrop-blur-sm rounded-2xl border border-gray-700/50 p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white">Help & Tips</h3>
                <button
                  onClick={() => setShowHelpPanel(false)}
                  className="p-1 rounded-lg hover:bg-gray-700/50 transition-colors"
                >
                  <span className="text-gray-400">×</span>
                </button>
              </div>
              <div className="space-y-4 text-sm text-gray-300">
                <div>
                  <h4 className="font-semibold text-teal mb-2">Color Guide</h4>
                  <ul className="space-y-1 text-xs">
                    <li>• Teal = Sections/Containers</li>
                    <li>• Blue = Images/Media</li>
                    <li>• Orange = Buttons/CTAs</li>
                    <li>• Gray = Text blocks</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold text-teal mb-2">Quick Tips</h4>
                  <ul className="space-y-1 text-xs">
                    <li>• Draw rough boxes, not perfect designs</li>
                    <li>• Label important sections</li>
                    <li>• Use templates for inspiration</li>
                    <li>• Add multiple pages for complex sites</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold text-teal mb-2">Tools</h4>
                  <ul className="space-y-1 text-xs">
                    <li>• Pen: Draw freehand</li>
                    <li>• Shapes: Create boxes/circles</li>
                    <li>• Select: Move and resize elements</li>
                    <li>• Fill: Color enclosed areas</li>
                    <li>• Move: Reposition images</li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="fixed bottom-8 right-8 flex flex-col gap-3 z-40">
        <button
          onClick={() => setShowHelpPanel(!showHelpPanel)}
          className="flex items-center gap-2 bg-gray-800/90 backdrop-blur-md text-white px-5 py-3 rounded-xl font-semibold hover:bg-gray-700/90 transition-all shadow-lg border border-gray-700/50"
        >
          <Sparkles className="w-5 h-5" />
          {showHelpPanel ? 'Hide Help' : 'Show Help'}
        </button>
        <button
          onClick={handleDone}
          className="flex items-center gap-2 bg-gradient-to-r from-teal to-teal/90 text-white px-6 py-3.5 rounded-xl font-bold hover:shadow-xl hover:shadow-teal/50 transition-all hover:scale-105 text-lg"
        >
          Submit My Sketch
        </button>
      </div>
    </div>
  );
}
