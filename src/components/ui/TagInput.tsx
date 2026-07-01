import React, { useState, useRef, useEffect } from 'react';
import { X, Tag } from 'lucide-react';

interface TagInputProps {
    tags: string[];
    onChange: (tags: string[]) => void;
    existingTags?: string[];
    placeholder?: string;
}

export function TagInput({ tags, onChange, existingTags = [], placeholder = "Add tags..." }: TagInputProps) {
    const [inputValue, setInputValue] = useState('');
    const [showSuggestions, setShowSuggestions] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    // Filter suggestions based on input
    const suggestions = inputValue.trim()
        ? existingTags.filter(t =>
            t.toLowerCase().includes(inputValue.toLowerCase()) &&
            !tags.includes(t) &&
            t.toLowerCase() !== inputValue.toLowerCase() // Don't show if exact match (it will be "New label" basically)
        )
        : existingTags.filter(t => !tags.includes(t)); // Show all unused tags when empty? Maybe too many. Let's show recent/popular eventually. For now, show none or all? 
    // Let's only show suggestions when typing or if we want to show all available. 
    // Better: input empty -> show nothing or recent. Input not empty -> filter.

    const isNewTag = inputValue.trim().length > 0 && !existingTags.includes(inputValue.trim()) && !tags.includes(inputValue.trim());

    // Handle outside click to close suggestions
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setShowSuggestions(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const addTag = (tag: string) => {
        const trimmedTag = tag.trim();
        if (trimmedTag && !tags.includes(trimmedTag)) {
            onChange([...tags, trimmedTag]);
            setInputValue('');
            setShowSuggestions(false);
        } else if (tags.includes(trimmedTag)) {
            setInputValue(''); // Just clear if already exists
            setShowSuggestions(false);
        }
    };

    const removeTag = (tagToRemove: string) => {
        onChange(tags.filter(tag => tag !== tagToRemove));
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            addTag(inputValue);
        } else if (e.key === 'Backspace' && inputValue === '' && tags.length > 0) {
            removeTag(tags[tags.length - 1]);
        }
    };

    return (
        <div className="space-y-2" ref={containerRef}>
            <label className="text-sm font-medium flex items-center gap-1">
                <Tag className="h-3.5 w-3.5" />
                Tags
            </label>
            <div
                className="flex flex-wrap items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-within:ring-2 focus-within:ring-ring"
                onClick={() => inputRef.current?.focus()}
            >
                {tags.map(tag => (
                    <span key={tag} className="flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground">
                        {tag}
                        <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); removeTag(tag); }}
                            className="ml-1 rounded-full hover:bg-secondary-foreground/20 p-0.5"
                        >
                            <X className="h-3 w-3" />
                        </button>
                    </span>
                ))}

                <div className="relative flex-1 min-w-[100px]">
                    <input
                        ref={inputRef}
                        type="text"
                        value={inputValue}
                        onChange={(e) => {
                            setInputValue(e.target.value);
                            setShowSuggestions(true);
                        }}
                        onKeyDown={handleKeyDown}
                        onFocus={() => setShowSuggestions(true)}
                        className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
                        placeholder={tags.length === 0 ? placeholder : ""}
                    />

                    {showSuggestions && (inputValue.trim() || suggestions.length > 0) && (
                        <div className="absolute top-full left-0 z-10 mt-1 w-full min-w-[200px] max-h-[200px] overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                            {suggestions.length > 0 && (
                                <div className="p-1">
                                    <div className="text-xs text-muted-foreground px-2 py-1">Suggestions</div>
                                    {suggestions.map(tag => (
                                        <button
                                            key={tag}
                                            type="button"
                                            className="w-full text-left px-2 py-1.5 text-sm rounded-sm hover:bg-accent hover:text-accent-foreground cursor-pointer"
                                            onClick={() => addTag(tag)}
                                        >
                                            {tag}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {isNewTag && (
                                <button
                                    type="button"
                                    className="w-full text-left px-2 py-1.5 text-sm rounded-sm hover:bg-accent hover:text-accent-foreground cursor-pointer flex items-center gap-2"
                                    onClick={() => addTag(inputValue)}
                                >
                                    <span>{inputValue}</span>
                                    <span className="text-xs text-muted-foreground">(New label)</span>
                                </button>
                            )}

                            {suggestions.length === 0 && !isNewTag && inputValue.trim() && (
                                <div className="p-2 text-sm text-muted-foreground text-center">
                                    Type Space or Enter to add
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
