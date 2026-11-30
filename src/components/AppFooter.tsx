import { ExternalLink } from "lucide-react";

export function AppFooter() {
  return (
    <footer className="mt-8 border-t border-paper-line pt-5 pb-4 text-center">
      <p className="text-xs font-semibold text-ink-secondary">
        Powered by Sasawat Jitsa-ard, Major Computer Science, Chulalongkorn
        University
      </p>
      <div className="mt-2 flex justify-center">
        <a
          href="https://github.com/lxckysky/Weight-training-"
          target="_blank"
          rel="noopener noreferrer"
          className="tap-btn inline-flex items-center gap-1.5 rounded-xl border border-paper-lineStrong bg-paper-card px-3.5 text-xs font-bold text-ink-primary hover:border-court hover:text-court"
        >
          <span>GitHub Source Code</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}
