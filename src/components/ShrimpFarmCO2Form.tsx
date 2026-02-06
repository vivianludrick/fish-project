import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useState, useEffect } from "react";
import { Plus, X, Upload, Trash2 } from "lucide-react";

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
import { Separator } from "@/components/ui/separator";

// Estimation constants for shrimp farm calculations
const ESTIMATION_CONSTANTS = {
  stockingDensity: 40, // shrimp per m² (semi-intensive default)
  avgHarvestWeightG: 22, // grams per shrimp
  fcr: 1.5, // Feed Conversion Ratio
  cultureDays: 120,
  aerationHoursPerDay: 14,
  hpPerKgBiomass: 450, // 1 HP per 450 kg shrimp
  hpToKw: 0.75,
  electricityOverhead: 0.15, // 15% overhead
};

// Calculation utilities
const calculateEstimates = (farmSizeKm2: number) => {
  const farmSizeM2 = farmSizeKm2 * 1_000_000; // Convert km² to m²
  
  // Stocking capacity
  const stockingCapacity = Math.round(farmSizeM2 * ESTIMATION_CONSTANTS.stockingDensity);
  
  // Total shrimps (default to 100% capacity)
  const totalShrimps = stockingCapacity;
  
  // Biomass calculation
  const biomassKg = (totalShrimps * ESTIMATION_CONSTANTS.avgHarvestWeightG) / 1000;
  
  // Total feed required
  const totalFeedKg = biomassKg * ESTIMATION_CONSTANTS.fcr;
  
  // Electricity calculation
  const requiredHp = biomassKg / ESTIMATION_CONSTANTS.hpPerKgBiomass;
  const powerKw = requiredHp * ESTIMATION_CONSTANTS.hpToKw;
  const dailyKwh = powerKw * ESTIMATION_CONSTANTS.aerationHoursPerDay;
  const totalKwh = dailyKwh * (1 + ESTIMATION_CONSTANTS.electricityOverhead);
  
  return {
    stockingCapacity,
    totalShrimps,
    biomassKg,
    totalFeedKg,
    dailyKwh: Math.round(totalKwh),
  };
};

type FeedItem = {
  id: string;
  url: string;
  name: string;
  amount: number;
  feedingFrequency: string;
  customFrequency?: number;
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
  shrimpStockingCapacity: z.number().int().min(1, "Stocking capacity must be at least 1 shrimp"),
  totalShrimps: z.number().int().min(1, "Total shrimps must be at least 1"),
});

const shrimpValidationSchema = shrimpFarmFormSchema.superRefine((val, ctx) => {
  if (val.totalShrimps > val.shrimpStockingCapacity) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Total shrimps cannot exceed stocking capacity",
      path: ["totalShrimps"],
    });
  }

  const totalPercentage = val.electricitySources.reduce((sum, source) => sum + source.percentageShare, 0);
  if (totalPercentage > 100) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Total electricity percentage (${totalPercentage}%) exceeds 100%`,
      path: ["electricitySources"],
    });
  }
});

type ShrimpFarmFormData = z.infer<typeof shrimpValidationSchema>;

const STORAGE_KEY = 'shrimpFarmFormData';

// Track which fields have been manually modified by the user
type UserModifiedFields = {
  shrimpStockingCapacity: boolean;
  totalShrimps: boolean;
  feedAmounts: boolean[]; // Track each feed item separately
  electricityConsumption: boolean[]; // Track each electricity source separately
};

export default function ShrimpFarmCO2Form() {
  const [feedPreviews, setFeedPreviews] = useState<FeedItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isDraggingInitial, setIsDraggingInitial] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState<number | null>(null);
  
  // Track which fields have been user-modified (to prevent auto-calculation from overwriting)
  const [userModifiedFields, setUserModifiedFields] = useState<UserModifiedFields>({
    shrimpStockingCapacity: false,
    totalShrimps: false,
    feedAmounts: [],
    electricityConsumption: [],
  });
  
  // Store current estimates for distribution logic
  const [currentEstimates, setCurrentEstimates] = useState<{
    totalFeedKg: number;
    totalKwh: number;
  } | null>(null);

  const form = useForm<ShrimpFarmFormData>({
    resolver: zodResolver(shrimpValidationSchema),
    defaultValues: {
      electricitySources: [{ sourceType: "grid", energyConsumption: 0, percentageShare: 0 }],
      feedItems: [],
      farmSize: 0,
      shrimpStockingCapacity: 0,
      totalShrimps: 0,
    },
  });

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
      } catch (e) {
        console.error('Failed to load saved data:', e);
      }
    }
    setIsLoaded(true);
  }, []);

  // Auto-calculate estimates when farm size changes
  useEffect(() => {
    if (!isLoaded) return;
    
    const farmSize = form.watch("farmSize");
    if (farmSize > 0) {
      const estimates = calculateEstimates(farmSize);
      setCurrentEstimates({
        totalFeedKg: estimates.totalFeedKg,
        totalKwh: estimates.dailyKwh,
      });
      
      // Update fields only if they haven't been user-modified
      const updates: Partial<ShrimpFarmFormData> = {};
      
      if (!userModifiedFields.shrimpStockingCapacity) {
        updates.shrimpStockingCapacity = estimates.stockingCapacity;
      }
      
      if (!userModifiedFields.totalShrimps) {
        updates.totalShrimps = estimates.totalShrimps;
      }
      
      // Auto-populate electricity source if not modified
      const currentSources = form.watch("electricitySources") || [];
      if (currentSources.length === 1 && !userModifiedFields.electricityConsumption[0]) {
        updates.electricitySources = [{
          sourceType: "grid",
          energyConsumption: estimates.dailyKwh,
          percentageShare: 100,
        }];
      }
      
      if (Object.keys(updates).length > 0) {
        form.reset({ ...form.getValues(), ...updates });
      }
    }
  }, [form.watch("farmSize"), isLoaded]);

  // Save data to localStorage whenever form values change
  useEffect(() => {
    if (!isLoaded) return;

    const subscription = form.watch((value) => {
      const dataToSave = {
        formData: value,
        feedPreviews: feedPreviews.map(preview => ({
          id: preview.id,
          name: preview.name,
          amount: preview.amount,
          url: '' // Don't save blob URLs
        })),
        userModifiedFields,
        currentEstimates
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
    });

    return () => subscription.unsubscribe();
  }, [form.watch, feedPreviews, isLoaded, userModifiedFields, currentEstimates]);

  const clearForm = () => {
    form.reset({
      electricitySources: [{ sourceType: "grid", energyConsumption: 0, percentageShare: 0 }],
      feedItems: [],
      farmSize: 0,
      shrimpStockingCapacity: 0,
      totalShrimps: 0,
    });
    setFeedPreviews([]);
    setUserModifiedFields({
      shrimpStockingCapacity: false,
      totalShrimps: false,
      feedAmounts: [],
      electricityConsumption: [],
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
          setFeedPreviews([{ id: newId, url: objectUrl, name: file.name, amount: 0, feedingFrequency: "once_per_day" }]);
          form.setValue("feedItems", [{ imageName: file.name, amount: 0, feedingFrequency: "once_per_day" }]);
        }
      }
    }
  };

  const totalShrimps = form.watch("totalShrimps");
  const shrimpStockingCapacity = form.watch("shrimpStockingCapacity");
  const electricitySources = form.watch("electricitySources");
  const feedItems = form.watch("feedItems");

  const totalPercentage = electricitySources?.reduce((sum, source) => sum + (source.percentageShare || 0), 0) || 0;

  function onSubmit(values: ShrimpFarmFormData) {
    console.log(values);
    alert("Form submitted successfully!");
  }

  const addElectricitySource = () => {
    const currentSources = electricitySources || [];
    let newEnergyConsumption = 0;
    let newPercentageShare = 0;

    // Calculate remaining kWh for new source if we have estimates
    if (currentEstimates) {
      const currentTotal = currentSources.reduce((sum, source, i) => {
        // Only count sources that haven't been user-modified
        if (!userModifiedFields.electricityConsumption[i] && source.energyConsumption) {
          return sum + source.energyConsumption;
        }
        return sum;
      }, 0);

      const remaining = Math.max(0, currentEstimates.totalKwh - currentTotal);
      if (remaining > 0) {
        newEnergyConsumption = Math.round(remaining);
        // Calculate percentage based on the total estimate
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
    const newFeedItem = { imageName: "", amount: 0, feedingFrequency: "once_per_day" as const };
    form.setValue("feedItems", [...(feedItems || []), newFeedItem]);
    setFeedPreviews([...feedPreviews, { id: newId, url: "", name: "", amount: 0, feedingFrequency: "once_per_day" }]);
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
      name: file.name
    };
    
    const newFeedItems = [...(feedItems || [])];
    newFeedItems[index] = { ...newFeedItems[index], imageName: file.name };
    
    // Calculate and set feed amount based on estimates and distribution logic
    if (currentEstimates && !userModifiedFields.feedAmounts[index]) {
      const currentTotal = newFeedItems.reduce((sum, item, i) => {
        if (i !== index && item.amount) {
          return sum + item.amount;
        }
        return sum;
      }, 0);
      
      const remaining = Math.max(0, currentEstimates.totalFeedKg - currentTotal);
      newFeedItems[index] = { ...newFeedItems[index], amount: remaining };
      newPreviews[index] = { ...newPreviews[index], amount: remaining };
    }
    
    setFeedPreviews(newPreviews);
    form.setValue("feedItems", newFeedItems);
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

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-10">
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
                          onChange={(e) => {
                            const value = e.target.value;
                            field.onChange(value === '' ? 0 : parseFloat(value));
                          }}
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
                  name="shrimpStockingCapacity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Shrimp Stocking Capacity</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="Maximum capacity"
                          value={field.value || ''}
                          onChange={(e) => {
                            const value = e.target.value;
                            field.onChange(value === '' ? 0 : parseInt(value));
                            setUserModifiedFields(prev => ({ ...prev, shrimpStockingCapacity: true }));
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        Maximum number of shrimps the farm can accommodate
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <Separator />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="totalShrimps"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Total Shrimps Stocked</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="Current stocked"
                          value={field.value || ''}
                          onChange={(e) => {
                            const value = e.target.value;
                            field.onChange(value === '' ? 0 : parseInt(value));
                            setUserModifiedFields(prev => ({ ...prev, totalShrimps: true }));
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        Actual number of shrimps currently in the farm
                      </FormDescription>
                      <FormMessage />
                      {totalShrimps > shrimpStockingCapacity && (
                        <p className="text-sm text-destructive font-medium">
                          Cannot exceed stocking capacity
                        </p>
                      )}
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
                  >
                    <input
                      type="file"
                      accept="image/jpg,image/jpeg,image/png"
                      id="feed-upload-initial"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const newId = `feed-${Date.now()}`;
                          const objectUrl = URL.createObjectURL(file);
                          setFeedPreviews([{ id: newId, url: objectUrl, name: file.name, amount: 0, feedingFrequency: "once_per_day" }]);
                          form.setValue("feedItems", [{ imageName: file.name, amount: 0, feedingFrequency: "once_per_day" }]);
                        }
                      }}
                    />
                    <label
                      htmlFor="feed-upload-initial"
                      className={`w-full aspect-square border-2 border-dashed rounded-lg flex flex-col items-center justify-center cursor-pointer transition-all ${
                        isDraggingInitial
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
                              className={`w-full h-48 border-2 border-dashed rounded-lg flex flex-col items-center justify-center cursor-pointer transition-all ${
                                isDraggingOver === index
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
                                  // Mark this electricity source as user-modified
                                  const newModifiedFields = [...userModifiedFields.electricityConsumption];
                                  newModifiedFields[index] = true;
                                  setUserModifiedFields(prev => ({
                                    ...prev,
                                    electricityConsumption: newModifiedFields
                                  }));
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
                <Button type="button" variant="outline" onClick={addElectricitySource}>
                  + Add Another Source
                </Button>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium">Total percentage:</span>
                  <span className={`text-lg font-bold ${totalPercentage > 100 ? "text-destructive" :
                    totalPercentage < 100 ? "text-yellow-600" : "text-green-600"
                    }`}>
                    {totalPercentage}%
                  </span>
                  {totalPercentage > 100 && (
                    <span className="text-sm text-destructive">(exceeds 100%)</span>
                  )}
                  {totalPercentage < 100 && totalPercentage > 0 && (
                    <span className="text-sm text-yellow-600">(consider adding more sources)</span>
                  )}
                  {totalPercentage === 100 && (
                    <span className="text-sm text-green-600">(optimal)</span>
                  )}
                </div>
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
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Clear Form
            </Button>
            <div className="flex gap-4">
              <Button type="button" variant="outline" size="lg">
                Cancel
              </Button>
              <Button type="submit" size="lg" className="min-w-[200px]">
                Submit Data
              </Button>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}
