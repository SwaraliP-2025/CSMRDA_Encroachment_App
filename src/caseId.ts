export const pad = (value: number, width = 4) => String(value).padStart(width, '0');
export const uniqueId = (sequence: number) => `CS-${new Date().getFullYear()}-${pad(sequence)}`;
