export class FilterState {
    location: string | null = $state(null);
    categories: string[] = $state([]);
    services: string[] = $state([]);
    howtobuy: string[] = $state([]);
    delivery: string[] = $state([]);
    certifications: string[] = $state([]);

    public reset() {
        this.location = null;
        this.categories = [];
        this.services = [];
        this.howtobuy = [];
        this.delivery = [];
        this.certifications = [];
    }
}