/**
 * Editable feed name input component
 * Shows feed name from backend analysis and allows user to edit it
 */

import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit2, Check, X, Sparkles } from "lucide-react";

interface FeedNameInputProps {
  feedName?: string;
  confidenceScore?: number;
  onFeedNameChange?: (newName: string) => void;
  disabled?: boolean;
}

export default function FeedNameInput({
  feedName,
  confidenceScore,
  onFeedNameChange,
  disabled = false
}: FeedNameInputProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(feedName || "");
  const [originalName, setOriginalName] = useState(feedName || "");

  useEffect(() => {
    if (feedName && feedName !== originalName) {
      setEditedName(feedName);
      setOriginalName(feedName);
      setIsEditing(false);
    }
  }, [feedName, originalName]);

  const handleEdit = () => {
    setEditedName(originalName);
    setIsEditing(true);
  };

  const handleSave = () => {
    setOriginalName(editedName);
    setIsEditing(false);
    onFeedNameChange?.(editedName);
  };

  const handleCancel = () => {
    setEditedName(originalName);
    setIsEditing(false);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      handleCancel();
    }
  };

  // Don't show component if no feed name is provided
  if (!feedName) {
    return null;
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium flex items-center gap-1">
          <Sparkles className="h-4 w-4 text-blue-500" />
          Analyzed Feed Name
        </span>
        {confidenceScore && (
          <Badge
            variant="secondary"
            className="text-xs"
            title={`Analysis confidence: ${(confidenceScore * 100).toFixed(1)}%`}
          >
            {(confidenceScore * 100).toFixed(0)}% confidence
          </Badge>
        )}
      </div>

      {isEditing ? (
        <div className="flex items-center gap-2">
          <Input
            value={editedName}
            onChange={(e) => setEditedName(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Enter feed name"
            className="flex-1"
            disabled={disabled}
            autoFocus
          />
          <Button
            size="sm"
            onClick={handleSave}
            disabled={disabled}
            className="h-9 px-2"
          >
            <Check className="h-4 w-4" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleCancel}
            disabled={disabled}
            className="h-9 px-2"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <div className="flex-1 p-2 bg-muted/50 rounded-md border min-h-10 flex items-center">
            <span className="text-sm">{originalName}</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleEdit}
            disabled={disabled}
            className="h-9 px-2"
          >
            <Edit2 className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
