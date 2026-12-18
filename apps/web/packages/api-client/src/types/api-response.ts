/**
 * Standard response envelope agreed by the NeuroScan Backend team.
 *
 * Endpoint-specific response shapes and pagination metadata remain separate
 * contracts. This type intentionally does not unwrap `data` or impose an
 * authentication/session policy.
 */
export interface ApiResponse<T> {
  isSuccess: boolean;
  statusCode: number;
  message: string;
  data: T | null;
  errors: string[];
  timestamp: string;
}
