interface CategorySelectorProps {
    value: string;
    onChange: (value: string) => void;
    categories: string[];
}

export function CategorySelector({ value, onChange, categories }: CategorySelectorProps) {
    return (
        <div className="space-y-2">
            <label className="text-sm font-medium">Category</label>
            <select
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                required
            >
                {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                ))}
            </select>
        </div>
    );
}
