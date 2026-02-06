import React from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { ESTIMATION_CONSTANTS } from '@/config/constants';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FormField, FormItem, FormLabel, FormControl, FormDescription, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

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

interface FarmInfoSectionProps<T extends Record<string, any> = Record<string, any>> {
  form: UseFormReturn<T>;
  totalShrimps: number;
}

export function FarmInfoSection({ form, totalShrimps }: FarmInfoSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          🏭 Farm Information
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
                  Number of shrimp per square kilometer (default: {ESTIMATION_CONSTANTS.stockingDensityPerKm2.toLocaleString()})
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
                  Duration of shrimp culture period (default: {ESTIMATION_CONSTANTS.cultureDays} days)
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </CardContent>
    </Card>
  );
}