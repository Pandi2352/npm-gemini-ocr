import { v4 as uuidv4 } from 'uuid';

export class Logger {
    private events: string[] = [];

    log(message: string) {
        const timestamp = new Date().toISOString();
        this.events.push(`${timestamp} - ${message}`);
    }

    getEvents() {
        return this.events;
    }
}

export function generateRequestId(): string {
    return uuidv4();
}

export function calculateDuration(startTime: Date, endTime: Date): number {
    return endTime.getTime() - startTime.getTime();
}
