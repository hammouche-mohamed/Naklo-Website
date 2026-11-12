/** Phone helper: numbers are stored as typed; links need only digits and "+". */
export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
