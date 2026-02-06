import ShrimpFarmCO2Form from '@/components/ShrimpFarmCO2Form';
import { ThemeProvider } from '@/components/theme-provider';
import { ThemeToggle } from '@/components/theme-toggle';
import { Github, FileText } from 'lucide-react';

function App() {
  return (
    <ThemeProvider defaultTheme="system" storageKey="shrimp-farm-theme">
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="container mx-auto px-4 h-14 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-sm">SF</span>
              </div>
              <span className="font-semibold text-lg">Shrimp Farm CO₂ Calculator</span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center w-9 h-9 rounded-md hover:bg-muted transition-colors"
              >
                <Github className="h-5 w-5" />
                <span className="sr-only">GitHub</span>
              </a>
              <a
                href="#"
                className="inline-flex items-center justify-center w-9 h-9 rounded-md hover:bg-muted transition-colors"
              >
                <FileText className="h-5 w-5" />
                <span className="sr-only">Research Paper</span>
              </a>
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main>
          <ShrimpFarmCO2Form />
        </main>
      </div>
    </ThemeProvider>
  );
}

export default App
