import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { useState, useEffect, useCallback, useRef } from "react";
import { Plus, X, Upload, Trash2, Loader2, Eye, AlertCircle } from "lucide-react";

import { ESTIMATION_CONSTANTS } from "@/config/constants";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { analyzeFeed, calculateCO2 } from "@/services/api";
import { type FeedAnalysisResult, type CO2CalculationResponse } from "@/types/api";
import CO2ResultsModal from "@/components/CO2ResultsModal";
import FeedNameInput from "@/components/FeedNameInput";
import { toast } from "sonner";

// Import estimation constants from config

// Utility functions for form handling
const createNumberInputChangeHandler = (
  field: { onChange: (value: any) => void },
  parseFunction: (value: string) => number = parseFloat
) => (e: React.ChangeEvent<HTMLInputElement>) => {
  const value = e.target.value;
  field.onChange(value === '' ? 0 : parseFunction(value));
};

const formatNumber = (value: number | null | undefined): string => {
  return value !== null && value !== undefined ? value.toLocaleString() : '';
};

// Calculation utilities
const calculateEstimates = (farmSizeKm2: number, stockingDensityPerKm2: number, cultureDays: number) => {
  // Total shrimps based on farm size and density
  const totalShrimps = Math.round(farmSizeKm2 * stockingDensityPerKm2);

  // Biomass calculation
  const biomassKg = (totalShrimps * ESTIMATION_CONSTANTS.avgHarvestWeightG) / 1000;

  // Total feed required for entire culture period
  const totalFeedKg = biomassKg * ESTIMATION_CONSTANTS.fcr;

  // Electricity calculation (for the culture period)
  const requiredHp = biomassKg / ESTIMATION_CONSTANTS.hpPerKgBiomass;
  const powerKw = requiredHp * ESTIMATION_CONSTANTS.hpToKw;
  const dailyKwh = powerKw * ESTIMATION_CONSTANTS.aerationHoursPerDay;
  const totalKwhForPeriod = dailyKwh * cultureDays * (1 + ESTIMATION_CONSTANTS.electricityOverhead);

  return {
    totalShrimps,
    biomassKg,
    totalFeedKg,
    totalKwh: Math.round(totalKwhForPeriod),
  };
};

// Feed analysis function
const analyzeFeedImage = async (
  file: File,
  totalShrimps: number,
  feedIndex: number,
  setFeedPreviews: React.Dispatch<React.SetStateAction<FeedItem[]>>
): Promise<void> => {
  // Set analyzing state
  setFeedPreviews(prev => prev.map((item, idx) =>
    idx === feedIndex ? { ...item, isAnalyzing: true } : item
  ));

  try {
    const result = await analyzeFeed(file, totalShrimps);

    if (result.success && result.data) {
      const resultData = result.data; // Capture data to avoid closure issues
      setFeedPreviews(prev => prev.map((item, idx) =>
        idx === feedIndex ? {
          ...item,
          analysisResult: resultData,
          amount: resultData.feed_amount_kg,
          customFeedName: resultData.feed_name,
          isAnalyzing: false
        } : item
      ));
    } else {
      console.error('Feed analysis failed:', result.error);
      setFeedPreviews(prev => prev.map((item, idx) =>
        idx === feedIndex ? { ...item, isAnalyzing: false } : item
      ));
    }
  } catch (error) {
    console.error('Error analyzing feed:', error);
    setFeedPreviews(prev => prev.map((item, idx) =>
      idx === feedIndex ? { ...item, isAnalyzing: false } : item
    ));
  }
};

type FeedItem = {
  id: string;
  url: string;
  name: string;
  amount: number;
  feedingFrequency: string;
  customFrequency?: number;
  file?: File;
  analysisResult?: FeedAnalysisResult;
  customFeedName?: string;
  isAnalyzing?: boolean;
};

const electricitySourceSchema = z.object({
  sourceType: z.enum(["solar", "wind", "coal", "diesel", "grid", "hydro"]),
  energyConsumption: z.number().min(0, "Energy consumption must be at least 0"),
  percentageShare: z.number().min(0).max(100, "Percentage share must be between 0 and 100"),
});

const feedItemSchema = z.object({
  imageName: z.string().min(1, "Feed image is required"),
  amount: z.number().min(0.01, "Feed amount must be at least 0.01 kg"),
  feedingFrequency: z.enum([
    "once_per_day",
    "twice_per_day",
    "three_times_per_day",
    "hourly",
    "custom"
  ]),
  customFrequency: z.number().min(1, "Custom frequency must be at least 1").optional(),
});

const shrimpFarmFormSchema = z.object({
  electricitySources: z.array(electricitySourceSchema).min(1, "At least one electricity source is required"),
  feedItems: z.array(feedItemSchema).min(1, "At least one feed type is required"),
  farmSize: z.number().min(0.0001, "Farm size must be at least 0.0001 square kilometers"),
  stockingDensity: z.number().int().min(1, "Stocking density must be at least 1 shrimp per km²"),
  cultureDays: z.number().int().min(1, "Culture days must be at least 1"),
});

const shrimpValidationSchema = shrimpFarmFormSchema.superRefine((val, ctx) => {
  const totalPercentage = val.electricitySources.reduce((sum, source) => sum + source.percentageShare, 0);

  if (totalPercentage > 100) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Total electricity percentage (${totalPercentage}%) exceeds 100%`,
      path: ["electricitySources"],
    });
  }

  if (totalPercentage < 100) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Total electricity percentage (${totalPercentage}%) must equal exactly 100% for accurate CO2 calculations`,
      path: ["electricitySources"],
    });
  }
});

type ShrimpFarmFormData = z.infer<typeof shrimpValidationSchema>;

const STORAGE_KEY = 'shrimpFarmFormData';

// Track which fields have been manually modified by the user
type UserModifiedFields = {
  feedAmounts: boolean[]; // Track each feed item separately
};

export default function ShrimpFarmCO2Form() {
  const [feedPreviews, setFeedPreviews] = useState<FeedItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isDraggingInitial, setIsDraggingInitial] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState<number | null>(null);

  // Track which fields have been user-modified (to prevent auto-calculation from overwriting)
  const [userModifiedFields, setUserModifiedFields] = useState<UserModifiedFields>({
    feedAmounts: [],
  });

  // Store current estimates for distribution logic
  const [currentEstimates, setCurrentEstimates] = useState<{
    totalShrimps: number;
    totalFeedKg: number;
    totalKwh: number;
  } | null>(null);

  // API integration states
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [co2Results, setCo2Results] = useState<CO2CalculationResponse | null>(null);
  const [showResultsModal, setShowResultsModal] = useState(false);
  const [previousResults, setPreviousResults] = useState<CO2CalculationResponse | null>(null);

  // Debounced save function to reduce localStorage writes
  const debouncedSave = useCallback((value: any) => {
    const dataToSave = {
      formData: value,
      feedPreviews: feedPreviews.map(preview => ({
        id: preview.id,
        name: preview.name,
        amount: preview.amount,
        url: '', // Don't save blob URLs
        customFeedName: preview.customFeedName,
        // Don't save file or analysis result
      })),
      userModifiedFields,
      currentEstimates,
      previousResults
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
  }, [feedPreviews, userModifiedFields, currentEstimates, previousResults]);

  // Debounce timeout for localStorage saves
  const [saveTimeout, setSaveTimeout] = useState<number | null>(null);

  const form = useForm<ShrimpFarmFormData>({
    resolver: zodResolver(shrimpValidationSchema),
    defaultValues: {
      electricitySources: [{ sourceType: "grid", energyConsumption: 0, percentageShare: 100 }],
      feedItems: [],
      farmSize: 0,
      stockingDensity: ESTIMATION_CONSTANTS.stockingDensityPerKm2,
      cultureDays: ESTIMATION_CONSTANTS.cultureDays,
    },
  });

  // Use useWatch to monitor form values without React Compiler warnings
  const watchedFarmSize = useWatch({ control: form.control, name: "farmSize" });
  const watchedStockingDensity = useWatch({ control: form.control, name: "stockingDensity" });
  const watchedCultureDays = useWatch({ control: form.control, name: "cultureDays" });

  const farmSize = form.watch("farmSize");
  const stockingDensity = form.watch("stockingDensity");
  const electricitySources = form.watch("electricitySources");
  const feedItems = form.watch("feedItems");

  const totalShrimps = currentEstimates?.totalShrimps ?? (farmSize > 0 && stockingDensity > 0 ? Math.round(farmSize * stockingDensity) : 0);

  // Load data from localStorage on mount
  useEffect(() => {
    const savedData = localStorage.getItem(STORAGE_KEY);
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        if (parsed.formData) {
          form.reset(parsed.formData);
        }
        if (parsed.feedPreviews) {
          // Restore feed previews without the blob URLs (they don't persist)
          setFeedPreviews(parsed.feedPreviews.map((item: FeedItem) => ({
            ...item,
            url: '' // Blob URLs can't be persisted, will be empty on reload
          })));
        }
        if (parsed.userModifiedFields) {
          setUserModifiedFields(parsed.userModifiedFields);
        }
        if (parsed.currentEstimates) {
          setCurrentEstimates(parsed.currentEstimates);
        }
        if (parsed.previousResults) {
          setPreviousResults(parsed.previousResults);
        }
      } catch (e) {
        console.error('Failed to load saved data:', e);
      }
    }
    setIsLoaded(true);
  }, []);

  // Auto-calculate estimates when farm size or stocking density or culture days change
  useEffect(() => {
    if (!isLoaded) return;

    if (watchedFarmSize > 0 && watchedStockingDensity > 0 && watchedCultureDays > 0) {
      const estimates = calculateEstimates(watchedFarmSize, watchedStockingDensity, watchedCultureDays);
      setCurrentEstimates({
        totalShrimps: estimates.totalShrimps,
        totalFeedKg: estimates.totalFeedKg,
        totalKwh: estimates.totalKwh,
      });

      // Auto-populate first electricity source if it has default values
      const currentSources = form.getValues("electricitySources") || [];
      if (currentSources.length === 1 && currentSources[0].energyConsumption === 0) {
        const updates: Partial<ShrimpFarmFormData> = {
          electricitySources: [{
            sourceType: "grid",
            energyConsumption: estimates.totalKwh,
            percentageShare: 100,
          }]
        };
        form.reset({ ...form.getValues(), ...updates });
      }
    }
  }, [watchedFarmSize, watchedStockingDensity, watchedCultureDays, isLoaded, form]);

  // Ref to track feed previews for analysis without causing re-renders
  const feedPreviewsRef = useRef(feedPreviews);
  feedPreviewsRef.current = feedPreviews;

  // Auto-analyze feed images when total shrimps becomes available
  useEffect(() => {
    if (totalShrimps > 0) {
      const currentPreviews = feedPreviewsRef.current;
      currentPreviews.forEach((preview, index) => {
        if (preview.file && !preview.analysisResult && !preview.isAnalyzing) {
          analyzeFeedImage(preview.file, totalShrimps, index, setFeedPreviews);
        }
      });
    }
  }, [totalShrimps]);

  // Also trigger analysis when new images are added (feedPreviews length changes)
  const feedPreviewsLengthRef = useRef(feedPreviews.length);
  useEffect(() => {
    if (feedPreviews.length > feedPreviewsLengthRef.current && totalShrimps > 0) {
      // New image was added, analyze the last one
      const lastIndex = feedPreviews.length - 1;
      const preview = feedPreviews[lastIndex];
      if (preview?.file && !preview.analysisResult && !preview.isAnalyzing) {
        analyzeFeedImage(preview.file, totalShrimps, lastIndex, setFeedPreviews);
      }
    }
    feedPreviewsLengthRef.current = feedPreviews.length;
  }, [feedPreviews.length, totalShrimps]);

  // Save data to localStorage whenever form values change (with debounce)
  useEffect(() => {
    if (!isLoaded) return;

    const subscription = form.watch((value) => {
      // Clear existing timeout
      if (saveTimeout) {
        clearTimeout(saveTimeout);
      }

      // Set new timeout to save after configured delay
      const timeout = setTimeout(() => {
        debouncedSave(value);
      }, ESTIMATION_CONSTANTS.UI_CONFIG.debounceDelayMs);

      setSaveTimeout(timeout);
    });

    return () => {
      subscription.unsubscribe();
      if (saveTimeout) {
        clearTimeout(saveTimeout);
      }
    };
  }, [form, debouncedSave, saveTimeout]);

  const clearForm = () => {
    form.reset({
      electricitySources: [{ sourceType: "grid", energyConsumption: 0, percentageShare: 0 }],
      feedItems: [],
      farmSize: 0,
      stockingDensity: ESTIMATION_CONSTANTS.stockingDensityPerKm2,
      cultureDays: ESTIMATION_CONSTANTS.cultureDays,
    });
    setFeedPreviews([]);
    setUserModifiedFields({
      feedAmounts: [],
    });
    setCurrentEstimates(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  const handleDragOver = (e: React.DragEvent, index?: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (index !== undefined) {
      setIsDraggingOver(index);
    } else {
      setIsDraggingInitial(true);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent, index?: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const fileInput = document.getElementById(`file-input-${index ?? 'initial'}`) as HTMLInputElement;
      fileInput?.click();
    }
  };

  const handleDragLeave = (e: React.DragEvent, index?: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (index !== undefined) {
      setIsDraggingOver(null);
    } else {
      setIsDraggingInitial(false);
    }
  };

  const handleDrop = (e: React.DragEvent, index?: number) => {
    e.preventDefault();
    e.stopPropagation();

    if (index !== undefined) {
      setIsDraggingOver(null);
    } else {
      setIsDraggingInitial(false);
    }

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.type.startsWith('image/')) {
        if (index !== undefined) {
          handleFeedImageUpload(index, file);
        } else {
          const newId = `feed-${Date.now()}`;
          const objectUrl = URL.createObjectURL(file);
          const newFeedItem = {
            id: newId,
            url: objectUrl,
            name: file.name,
            amount: 0,
            feedingFrequency: "once_per_day",
            file,
            isAnalyzing: true
          };
          setFeedPreviews([newFeedItem]);
          form.setValue("feedItems", [{ imageName: file.name, amount: 0, feedingFrequency: "once_per_day" }]);

          // Auto-analyze the feed image
          if (totalShrimps > 0) {
            analyzeFeedImage(file, totalShrimps, 0, setFeedPreviews);
          }
        }
      }
    }
  };

  const onSubmit = async (values: ShrimpFarmFormData) => {
    // Validate that we have at least one feed image
    if (feedPreviews.length === 0 || !feedPreviews[0].file) {
      const errorMsg = 'Please upload at least one feed image before calculating CO₂ emissions.';
      setApiError(errorMsg);
      toast.error(errorMsg);
      return;
    }

    setIsLoading(true);
    setApiError(null);

    try {
      // Use the first feed image for CO2 calculation
      const mainFeedImage = feedPreviews[0].file;

      if (!mainFeedImage) {
        throw new Error('No feed image available');
      }

      const result = await calculateCO2({
        image: mainFeedImage,
        total_shrimps: totalShrimps,
        farm_size_km2: values.farmSize,
        stocking_density: values.stockingDensity,
        culture_days: values.cultureDays,
      });

      if (result.success && result.data) {
        setCo2Results(result.data);
        setPreviousResults(result.data);
        setShowResultsModal(true);
      } else {
        const errorMsg = result.error || 'Failed to calculate CO₂ emissions';
        setApiError(errorMsg);
        toast.error(errorMsg);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'An unexpected error occurred';
      setApiError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };



  const addElectricitySource = () => {
    const currentSources = electricitySources || [];
    let newEnergyConsumption = 0;
    let newPercentageShare = 0;

    if (currentEstimates) {
      const currentTotal = currentSources.reduce((sum, source) => {
        return sum + (source.energyConsumption || 0);
      }, 0);

      const remaining = Math.max(0, currentEstimates.totalKwh - currentTotal);
      if (remaining > 0) {
        newEnergyConsumption = Math.round(remaining);
        newPercentageShare = Math.round((remaining / currentEstimates.totalKwh) * 100);
      }
    }

    const newSource = {
      sourceType: "grid" as const,
      energyConsumption: newEnergyConsumption,
      percentageShare: newPercentageShare
    };

    form.setValue("electricitySources", [...currentSources, newSource]);
  };

  const removeElectricitySource = (index: number) => {
    if (electricitySources && electricitySources.length > 1) {
      const newSources = [...electricitySources];
      newSources.splice(index, 1);
      form.setValue("electricitySources", newSources);
    }
  };

  const addFeedItem = () => {
    const newId = `feed-${Date.now()}`;
    let newAmount = 0;

    if (currentEstimates) {
      const currentTotal = feedItems.reduce((sum, item) => {
        return sum + (item.amount || 0);
      }, 0);
      newAmount = Math.max(0, currentEstimates.totalFeedKg - currentTotal);
    }

    const newFeedItem = { imageName: "", amount: newAmount, feedingFrequency: "once_per_day" as const };
    form.setValue("feedItems", [...(feedItems || []), newFeedItem]);
    setFeedPreviews([...feedPreviews, { id: newId, url: "", name: "", amount: newAmount, feedingFrequency: "once_per_day" }]);
  };

  const removeFeedItem = (index: number) => {
    if (feedItems && feedItems.length > 0) {
      const newFeedItems = [...feedItems];
      newFeedItems.splice(index, 1);
      form.setValue("feedItems", newFeedItems);

      const newPreviews = [...feedPreviews];
      if (newPreviews[index]?.url) {
        URL.revokeObjectURL(newPreviews[index].url);
      }
      newPreviews.splice(index, 1);
      setFeedPreviews(newPreviews);
    }
  };

  const handleFeedImageUpload = (index: number, file: File) => {
    const objectUrl = URL.createObjectURL(file);
    const newPreviews = [...feedPreviews];
    newPreviews[index] = {
      ...newPreviews[index],
      url: objectUrl,
      name: file.name,
      file,
      isAnalyzing: true
    };

    const newFeedItems = [...(feedItems || [])];
    newFeedItems[index] = { ...newFeedItems[index], imageName: file.name };

    if (currentEstimates) {
      const currentTotal = newFeedItems.reduce((sum, item) => {
        return sum + (item.amount || 0);
      }, 0);

      const remaining = Math.max(0, currentEstimates.totalFeedKg - currentTotal);
      newFeedItems[index] = { ...newFeedItems[index], amount: remaining };
      newPreviews[index] = { ...newPreviews[index], amount: remaining };
    }

    setFeedPreviews(newPreviews);
    form.setValue("feedItems", newFeedItems);

    // Auto-analyze the feed image
    if (totalShrimps > 0) {
      analyzeFeedImage(file, totalShrimps, index, setFeedPreviews);
    }
  };

  const handleFeedAmountChange = (index: number, amount: number) => {
    const newFeedItems = [...(feedItems || [])];
    newFeedItems[index] = { ...newFeedItems[index], amount };
    form.setValue("feedItems", newFeedItems);

    const newPreviews = [...feedPreviews];
    newPreviews[index] = { ...newPreviews[index], amount };
    setFeedPreviews(newPreviews);

    // Mark this feed amount as user-modified
    const newModifiedFields = [...userModifiedFields.feedAmounts];
    newModifiedFields[index] = true;
    setUserModifiedFields(prev => ({
      ...prev,
      feedAmounts: newModifiedFields
    }));
  };

  const removeFeedImage = (index: number) => {
    const newPreviews = [...feedPreviews];
    if (newPreviews[index]?.url) {
      URL.revokeObjectURL(newPreviews[index].url);
    }
    newPreviews[index] = { ...newPreviews[index], url: "", name: "" };
    setFeedPreviews(newPreviews);

    const newFeedItems = [...(feedItems || [])];
    newFeedItems[index] = { ...newFeedItems[index], imageName: "" };
    form.setValue("feedItems", newFeedItems);
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl">
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="text-3xl">Shrimp Farm CO₂ Input Collection</CardTitle>
          <CardDescription className="text-base">
            Fill in all the required information about your shrimp farm to calculate CO₂ emissions
          </CardDescription>
        </CardHeader>
      </Card>

      {apiError && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{apiError}</AlertDescription>
        </Alert>
      )}

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit, (errors) => {
            // Handle validation errors
            const errorCount = Object.keys(errors).length;
            if (errorCount > 0) {
              toast.error(`Please fix the ${errorCount} error${errorCount > 1 ? 's' : ''} in the form before submitting.`);
              console.error("Form validation errors:", errors);
            }
          })}
          className="space-y-10"
          aria-label="Shrimp Farm CO2 Calculator Form"
          noValidate
        >
          <Card>
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <span className="bg-primary/10 text-primary px-2 py-1 rounded-md text-sm">1</span>
                Farm Information
              </CardTitle>
              <CardDescription>
                Provide details about your shrimp farm
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="farmSize"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Farm Size (km²)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.0001"
                          placeholder="Enter farm size in square kilometers"
                          value={field.value || ''}
                          onChange={createNumberInputChangeHandler(field, parseFloat)}
                        />
                      </FormControl>
                      <FormDescription>
                        Total area of the shrimp farm in square kilometers
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="stockingDensity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Stocking Density (shrimp/km²)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="Number of shrimp per km²"
                          value={field.value || ''}
                          onChange={createNumberInputChangeHandler(field, parseInt)}
                        />
                      </FormControl>
                      <FormDescription>
                        Number of shrimp per square kilometer (default: 40,000,000)
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormItem>
                  <FormLabel>Total Shrimps Stocked</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      value={formatNumber(totalShrimps)}
                      disabled
                      className="bg-muted/50 font-medium"
                    />
                  </FormControl>
                  <FormDescription>
                    Calculated from farm size × stocking density
                  </FormDescription>
                </FormItem>

                <FormField
                  control={form.control}
                  name="cultureDays"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Culture Days</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="Number of days"
                          value={field.value || ''}
                          onChange={createNumberInputChangeHandler(field, parseInt)}
                        />
                      </FormControl>
                      <FormDescription>
                        Duration of shrimp culture period (default: 120 days)
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <span className="bg-primary/10 text-primary px-2 py-1 rounded-md text-sm">2</span>
                Feed Information
              </CardTitle>
              <CardDescription>
                Upload images of different feed types with their amounts
              </CardDescription>
            </CardHeader>
            <CardContent>
              {form.formState.errors.feedItems && (
                <p className="text-sm text-destructive mb-4">
                  {form.formState.errors.feedItems.message}
                </p>
              )}

              {feedPreviews.length === 0 ? (
                <div className="flex justify-center">
                  <div
                    className="w-full max-w-[280px]"
                    onDragOver={(e) => handleDragOver(e)}
                    onDragLeave={(e) => handleDragLeave(e)}
                    onDrop={(e) => handleDrop(e)}
                    onKeyDown={(e) => handleKeyPress(e)}
                    role="button"
                    tabIndex={0}
                    aria-label="Upload feed image"
                    aria-describedby="upload-instructions"
                  >
                    <input
                      type="file"
                      accept="image/jpg,image/jpeg,image/png"
                      id="feed-upload-initial"
                      className="hidden"
                      aria-hidden="true"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const newId = `feed-${Date.now()}`;
                          const objectUrl = URL.createObjectURL(file);
                          const newFeedItem = {
                            id: newId,
                            url: objectUrl,
                            name: file.name,
                            amount: 0,
                            feedingFrequency: "once_per_day",
                            file,
                            isAnalyzing: true
                          };
                          setFeedPreviews([newFeedItem]);
                          form.setValue("feedItems", [{ imageName: file.name, amount: 0, feedingFrequency: "once_per_day" }]);

                          // Auto-analyze the feed image
                          if (totalShrimps > 0) {
                            analyzeFeedImage(file, totalShrimps, 0, setFeedPreviews);
                          }
                        }
                      }}
                    />
                    <label
                      htmlFor="feed-upload-initial"
                      id="upload-instructions"
                      className={`w-full aspect-square border-2 border-dashed rounded-lg flex flex-col items-center justify-center cursor-pointer transition-all ${isDraggingInitial
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-muted-foreground/25 text-muted-foreground hover:border-muted-foreground/50 hover:bg-muted/50"
                        }`}
                    >
                      <Upload className="h-12 w-12 mb-3" />
                      <span className="text-sm font-medium">Add Feed Image</span>
                    </label>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-4">
                  {feedPreviews.map((preview, index) => (
                    <div key={preview.id} className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.75rem)] bg-muted/30 p-4 rounded-lg space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Feed Type {index + 1}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeFeedItem(index)}
                          className="h-6 w-6 p-0"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="relative">
                        <input
                          type="file"
                          accept="image/jpg,image/jpeg,image/png"
                          id={`feed-upload-${index}`}
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              handleFeedImageUpload(index, file);
                            }
                          }}
                        />

                        {preview.url ? (
                          <div className="space-y-3">
                            <div className="relative group">
                              <img
                                src={preview.url}
                                alt={preview.name}
                                className="w-full h-48 object-cover rounded-lg border"
                              />
                              <Button
                                type="button"
                                variant="destructive"
                                size="icon"
                                className="absolute -top-2 -right-2 h-6 w-6 rounded-full"
                                onClick={() => removeFeedImage(index)}
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                              {preview.name}
                            </p>

                            {preview.isAnalyzing && (
                              <div className="flex items-center gap-2 text-sm text-blue-600">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Analyzing feed image...
                              </div>
                            )}

                            {preview.analysisResult && (
                              <FeedNameInput
                                feedName={preview.customFeedName || preview.analysisResult.feed_name}
                                onFeedNameChange={(newName) => {
                                  const newPreviews = [...feedPreviews];
                                  newPreviews[index] = { ...newPreviews[index], customFeedName: newName };
                                  setFeedPreviews(newPreviews);
                                }}
                              />
                            )}

                            <div className="space-y-2">
                              <label className="text-sm font-medium">
                                Feed Amount (kg)
                              </label>
                              <Input
                                type="number"
                                step="0.01"
                                placeholder="Amount in kg"
                                value={preview.amount || ''}
                                onChange={(e) => {
                                  const value = e.target.value;
                                  handleFeedAmountChange(index, value === '' ? 0 : parseFloat(value));
                                }}
                              />
                              {form.formState.errors.feedItems?.[index]?.amount && (
                                <p className="text-sm text-destructive">
                                  {form.formState.errors.feedItems[index]?.amount?.message}
                                </p>
                              )}
                            </div>

                            <div className="space-y-2 pt-2 border-t border-border">
                              <label className="text-sm font-medium">
                                Feeding Frequency
                              </label>
                              <Select
                                value={feedItems[index]?.feedingFrequency || "once_per_day"}
                                onValueChange={(value) => {
                                  const newFeedItems = [...(feedItems || [])];
                                  newFeedItems[index] = { ...newFeedItems[index], feedingFrequency: value as "once_per_day" | "twice_per_day" | "three_times_per_day" | "hourly" | "custom" };
                                  form.setValue("feedItems", newFeedItems);
                                }}
                              >
                                <SelectTrigger className="w-full">
                                  <SelectValue placeholder="Select frequency" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="once_per_day">Once per day</SelectItem>
                                  <SelectItem value="twice_per_day">Twice per day</SelectItem>
                                  <SelectItem value="three_times_per_day">Three times per day</SelectItem>
                                  <SelectItem value="hourly">Hourly</SelectItem>
                                  <SelectItem value="custom">Custom</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            {feedItems[index]?.feedingFrequency === "custom" && (
                              <div className="space-y-2">
                                <label className="text-sm font-medium">
                                  Custom Frequency
                                </label>
                                <Input
                                  type="number"
                                  placeholder="Times per day"
                                  value={feedItems[index]?.customFrequency || ""}
                                  onChange={(e) => {
                                    const newFeedItems = [...(feedItems || [])];
                                    newFeedItems[index] = {
                                      ...newFeedItems[index],
                                      customFrequency: parseFloat(e.target.value) || 0
                                    };
                                    form.setValue("feedItems", newFeedItems);
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          <div
                            className="w-full"
                            onDragOver={(e) => handleDragOver(e, index)}
                            onDragLeave={(e) => handleDragLeave(e, index)}
                            onDrop={(e) => handleDrop(e, index)}
                          >
                            <label
                              htmlFor={`feed-upload-${index}`}
                              className={`w-full h-48 border-2 border-dashed rounded-lg flex flex-col items-center justify-center cursor-pointer transition-all ${isDraggingOver === index
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-muted-foreground/25 text-muted-foreground hover:border-muted-foreground/50 hover:bg-muted/50"
                                }`}
                            >
                              <Upload className="h-8 w-8 mb-2" />
                              <span className="text-sm font-medium">Click to upload</span>
                              <span className="text-xs mt-1">or drag and drop</span>
                              <span className="text-xs text-muted-foreground/60 mt-2">
                                JPG, PNG up to 10MB
                              </span>
                            </label>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={addFeedItem}
                    className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.75rem)] aspect-square border-2 border-dashed border-muted-foreground/25 rounded-lg flex flex-col items-center justify-center text-muted-foreground hover:border-muted-foreground/50 hover:bg-muted/50 transition-all"
                  >
                    <Plus className="h-12 w-12 mb-3" />
                    <span className="text-sm font-medium">Add Feed Type</span>
                  </button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <span className="bg-primary/10 text-primary px-2 py-1 rounded-md text-sm">3</span>
                Electricity Sources
              </CardTitle>
              <CardDescription>
                Specify all electricity sources used on your farm and their contribution
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {electricitySources?.map((_source, index) => (
                <div key={index} className="bg-muted/30 p-4 rounded-lg space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                    <div className="md:col-span-4">
                      <FormField
                        control={form.control}
                        name={`electricitySources.${index}.sourceType`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Source Type</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select source type" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="solar">Solar</SelectItem>
                                <SelectItem value="wind">Wind</SelectItem>
                                <SelectItem value="coal">Coal</SelectItem>
                                <SelectItem value="diesel">Diesel</SelectItem>
                                <SelectItem value="grid">Grid</SelectItem>
                                <SelectItem value="hydro">Hydro</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="md:col-span-4">
                      <FormField
                        control={form.control}
                        name={`electricitySources.${index}.energyConsumption`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Energy Consumption (kWh/day)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                placeholder="0"
                                value={field.value || ''}
                                onChange={(e) => {
                                  const value = e.target.value;
                                  field.onChange(value === '' ? 0 : parseFloat(value));
                                }}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="md:col-span-3">
                      <FormField
                        control={form.control}
                        name={`electricitySources.${index}.percentageShare`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Percentage Share (%)</FormLabel>
                            <FormControl>
                              <Slider
                                defaultValue={[field.value || 0]}
                                max={100}
                                step={1}
                                onValueChange={(value) => field.onChange(value[0])}
                                className="py-2"
                              />
                            </FormControl>
                            <span className="text-sm font-medium">{field.value || 0}%</span>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="md:col-span-1 flex items-center">
                      {electricitySources.length > 1 && (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => removeElectricitySource(index)}
                          className="w-full"
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 p-4 bg-muted/20 rounded-lg">
                <Button
                  type="button"
                  variant="outline"
                  onClick={addElectricitySource}
                  aria-label="Add another electricity source"
                >
                  + Add Another Source
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-between items-center">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={clearForm}
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
              aria-label="Clear all form data"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Clear Form
            </Button>
            <div className="flex gap-4">
              {previousResults && (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => {
                    setCo2Results(previousResults);
                    setShowResultsModal(true);
                  }}
                  className="flex items-center gap-2"
                >
                  <Eye className="h-4 w-4" />
                  Show Previous Result
                </Button>
              )}
              <Button
                type="submit"
                size="lg"
                className="min-w-[200px]"
                disabled={isLoading}
                aria-label="Submit shrimp farm CO2 data for calculation"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Calculating...
                  </>
                ) : (
                  'Submit Data'
                )}
              </Button>
            </div>
          </div>
        </form>
      </Form>

      <CO2ResultsModal
        isOpen={showResultsModal}
        onClose={() => setShowResultsModal(false)}
        results={co2Results}
      />
    </div>
  );
}
