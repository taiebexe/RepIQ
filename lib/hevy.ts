import { syncPublic } from './hevy/public'
import { hevyFetch } from './hevy/http'
export async function validateHevyKey(apiKey: string): Promise<boolean> { try { await hevyFetch('https://api.hevyapp.com/v1/workouts/count', { headers: { 'api-key': apiKey } }); return true } catch { return false } }
export async function fetchAllWorkouts(apiKey: string) { return (await syncPublic(apiKey)).workouts }
