import React, { useState } from 'react';
import { Trash } from 'lucide-react';
import { SET_OPTIONS, REP_OPTIONS, WEIGHT_OPTIONS, DAY_OPTIONS, NOTE_OPTIONS } from '../../../data/workoutExercisePresets.js';

// A real select (not a datalist) with an optional custom-entry escape hatch.
function RoutineSelect({
  label, value, options, onChange, onCustomChange = onChange, customLabel,
  type = 'text', required = false, min, step, maxLength, placeholder, groupOptions = false,
  format = value => String(value), className = ''
}) {
  const [customMode, setCustomMode] = useState(false);
  const rawValue = String(value ?? '');
  const values = options.map(option => String(groupOptions ? option.name : option));
  const knownValue = values.includes(rawValue);
  const currentValue = customMode ? 'custom' : knownValue ? 'value:' + rawValue : rawValue ? 'current' : '';
  const renderOption = option => {
    const text = groupOptions ? option.name : String(option);
    return <option key={text} value={'value:' + text}>{groupOptions ? option.name : format(option)}</option>;
  };
  const handleSelect = event => {
    const current = event.target.value;
    if (current === 'custom') {
      setCustomMode(true);
      return;
    }
    setCustomMode(false);
    if (current.startsWith('value:')) onChange(current.slice(6));
    else if (current === '') onChange('');
  };
  const grouped = groupOptions ? options.reduce((groups, option) => {
    const name = option.group || 'Other';
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(option);
    return groups;
  }, new Map()) : null;

  return (
    <label className={`routine-dropdown-field ${className}`}>
      <span>{label}</span>
      <select className="glass-input routine-select" aria-label={label} value={currentValue} required={required} onChange={handleSelect}>
        {placeholder && <option value="" disabled={required}>{placeholder}</option>}
        {!knownValue && rawValue !== '' && <option value="current">{format(rawValue)} (current)</option>}
        {groupOptions ? [...grouped.entries()].map(([group, items]) => (
          <optgroup key={group} label={group}>{items.map(renderOption)}</optgroup>
        )) : options.map(renderOption)}
        {customLabel && <option value="custom">{customLabel}</option>}
      </select>
      {customMode && (
        <input className="glass-input routine-custom-input" aria-label={`Custom ${label}`}
          type={type} value={rawValue} min={min} step={step} maxLength={maxLength}
          required={required} placeholder={`Enter ${label.toLowerCase()}`}
          onChange={event => onCustomChange(event.target.value)} />
      )}
    </label>
  );
}

export default function ExerciseRoutineRow({ row, options, onSelectExercise, onChange, onRemove, canRemove }) {
  const revision = row._presetRevision || 0;
  return (
    <div className="glass-card routine-dropdown-row">
      <div className="workout-exercise-fields routine-dropdown-grid">
        <RoutineSelect label="Exercise Name" value={row.exercise_name} options={options}
          groupOptions required maxLength={100} placeholder="Select an exercise..."
          customLabel="Custom exercise name..."
          onChange={onSelectExercise} onCustomChange={value => onChange('exercise_name', value)} />
        <RoutineSelect key={`sets-${revision}`} label="Sets" value={row.sets} options={SET_OPTIONS}
          customLabel="Custom sets..." required type="number" min="1" step="1" onChange={value => onChange('sets', value)} />
        <RoutineSelect key={`reps-${revision}`} label="Reps" value={row.reps} options={REP_OPTIONS}
          customLabel="Custom reps..." required type="number" min="1" step="1" onChange={value => onChange('reps', value)} />
        <RoutineSelect key={`weight-${revision}`} label="Weight (lbs)" value={row.weight_lbs} options={WEIGHT_OPTIONS}
          format={value => Number(value) === 0 ? '0 (Not set)' : String(value)}
          customLabel="Custom weight..." required type="number" min="0" step="1"
          onChange={value => onChange('weight_lbs', value)} />
        <RoutineSelect key={`day-${revision}`} label="Training Day" value={row.day_of_week} options={DAY_OPTIONS}
          required onChange={value => onChange('day_of_week', value)} />
      </div>
      <div className="routine-notes-row">
        <RoutineSelect key={`notes-${revision}`} label="Notes" value={row.notes}
          options={[...new Set([...NOTE_OPTIONS, row.notes || ''])]}
          format={value => value || 'No notes'} customLabel="Write custom notes..."
          onChange={value => onChange('notes', value)} />
        {canRemove && <button type="button" className="routine-delete-button" aria-label="Remove exercise" title="Remove exercise" onClick={onRemove}><Trash size={18} /></button>}
      </div>
    </div>
  );
}
