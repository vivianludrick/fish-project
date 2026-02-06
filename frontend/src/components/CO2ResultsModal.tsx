/**
 * Modal component for displaying CO2 calculation results in JSON format
 */

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Copy, Download, X } from "lucide-react";
import { useState } from "react";
import { type CO2CalculationResponse } from "@/types/api";

interface CO2ResultsModalProps {
  isOpen: boolean;
  onClose: () => void;
  results: CO2CalculationResponse | null;
}

export default function CO2ResultsModal({ isOpen, onClose, results }: CO2ResultsModalProps) {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = async () => {
    if (!results) return;

    try {
      await navigator.clipboard.writeText(JSON.stringify(results, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  };

  const downloadJSON = () => {
    if (!results) return;

    const dataStr = JSON.stringify(results, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `co2-calculation-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!results) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-xl">CO₂ Calculation Results</DialogTitle>
              <DialogDescription className="mt-2">
                Complete CO₂ emissions analysis for your shrimp farm in JSON format
              </DialogDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-8 w-8"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={copyToClipboard}
              className="flex items-center gap-2"
            >
              <Copy className="h-4 w-4" />
              {copied ? 'Copied!' : 'Copy JSON'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={downloadJSON}
              className="flex items-center gap-2"
            >
              <Download className="h-4 w-4" />
              Download JSON
            </Button>
          </div>

          <div className="relative">
            <pre className="bg-muted p-4 rounded-lg overflow-x-auto text-sm">
              <code>{JSON.stringify(results, null, 2)}</code>
            </pre>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 border-t">
            <div className="bg-blue-50 p-4 rounded-lg">
              <h4 className="font-semibold text-blue-900 mb-2">Total Shrimps</h4>
              <p className="text-2xl font-bold text-blue-600">
                {results.total_shrimps.toLocaleString()}
              </p>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <h4 className="font-semibold text-green-900 mb-2">Daily Feed (kg)</h4>
              <p className="text-2xl font-bold text-green-600">
                {results.estimated_daily_feed_kg.toFixed(2)}
              </p>
            </div>
            <div className="bg-orange-50 p-4 rounded-lg">
              <h4 className="font-semibold text-orange-900 mb-2">Total CO₂ (kg)</h4>
              <p className="text-2xl font-bold text-orange-600">
                {results.co2_emissions_kg?.toFixed(2) || 'N/A'}
              </p>
            </div>
          </div>

          <div className="bg-muted/50 p-4 rounded-lg">
            <h4 className="font-semibold mb-2">Feed Analysis Details</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
              <div>
                <span className="font-medium">Feed Name:</span> {results.feed_analysis.feed_name}
              </div>
              <div>
                <span className="font-medium">Daily Amount:</span> {results.feed_analysis.feed_amount_kg} kg
              </div>
              <div>
                <span className="font-medium">Feeding Frequency:</span> {results.feed_analysis.feeding_frequency.replace(/_/g, ' ')}
              </div>
              {results.feed_analysis.confidence_score && (
                <div>
                  <span className="font-medium">Confidence:</span> {(results.feed_analysis.confidence_score * 100).toFixed(1)}%
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
