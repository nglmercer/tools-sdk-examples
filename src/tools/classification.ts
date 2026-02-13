import { z } from 'zod';
import { ClassificationInputSchema, ClassificationResultSchema } from '../types/index.js';

// Classification tool schemas
export const ClassificationInputSchemaExtended = ClassificationInputSchema.extend({
  model: z.string().optional(),
  temperature: z.number().optional(),
  maxAlternatives: z.number().optional(),
  categories: z.array(z.string()).min(1, 'Categories array must have at least one element')
});

export const ClassificationResultSchemaExtended = ClassificationResultSchema.extend({
  processingTime: z.number().optional(),
  modelUsed: z.string().optional()
});

export type ClassificationInput = z.infer<typeof ClassificationInputSchemaExtended>;
export type ClassificationResult = z.infer<typeof ClassificationResultSchemaExtended>;

// Classification tool implementation
export const classificationTool = {
  name: 'classification',
  description: 'Classifies text into predefined categories with confidence scoring',
  schema: ClassificationInputSchemaExtended,
  handler: async (input: ClassificationInput): Promise<ClassificationResult> => {
    const startTime = Date.now();
    
    const { text, categories, confidenceThreshold = 0.5, model, temperature, maxAlternatives = 3 } = input;
    
    // Simulate AI classification (in real implementation, this would call an AI provider)
    const result = await simulateClassification(text, categories, confidenceThreshold, model, temperature, maxAlternatives);
    
    const processingTime = Date.now() - startTime;
    
    return {
      ...result,
      processingTime,
      modelUsed: model || 'default-classifier'
    };
  }
};

// Helper function to simulate classification
async function simulateClassification(
  text: string,
  categories: string[],
  confidenceThreshold: number,
  model?: string,
  temperature?: number,
  maxAlternatives: number = 3
): Promise<ClassificationResult> {
  // Simulate processing delay
  await new Promise(resolve => setTimeout(resolve, 100));
  
  // Simple classification logic - in real implementation, this would use AI
  const categoryScores = calculateCategoryScores(text, categories);
  
  // Filter by confidence threshold
  const validCategories = categoryScores.filter(([category, score]) => score >= confidenceThreshold);
  
  if (validCategories.length === 0) {
    // Return the highest scoring category even if below threshold
    const bestCategory = categoryScores.reduce((best, current) => 
      current[1] > best[1] ? current : best
    );
    return {
      category: bestCategory[0],
      confidence: bestCategory[1],
      alternatives: []
    };
  }
  
  // Sort by confidence and take the best
  validCategories.sort((a, b) => b[1] - a[1]);
  const [bestCategory, bestConfidence] = validCategories[0];
  
  // Generate alternatives (other categories with decent confidence)
  const alternatives = validCategories.slice(1, maxAlternatives + 1)
    .map(([category, confidence]) => ({
      category,
      confidence
    }));
  
  return {
    category: bestCategory,
    confidence: bestConfidence,
    alternatives
  };
}

// Helper function to calculate category scores
function calculateCategoryScores(text: string, categories: string[]): [string, number][] {
  const scores: [string, number][] = [];
  
  // Simple keyword-based scoring - in real implementation, this would be more sophisticated
  const textLower = text.toLowerCase();
  
  for (const category of categories) {
    const categoryLower = category.toLowerCase();
    let score = 0.1; // Base score
    
    // Check for category keywords
    const categoryWords = categoryLower.split(' ');
    for (const word of categoryWords) {
      if (textLower.includes(word)) {
        score += 0.2;
      }
    }
    
    // Check for common patterns
    if (textLower.includes('urgent') || textLower.includes('important')) {
      if (categoryLower.includes('priority') || categoryLower.includes('urgent')) {
        score += 0.3;
      }
    }
    
    if (textLower.includes('question') || textLower.includes('?')) {
      if (categoryLower.includes('question') || categoryLower.includes('inquiry')) {
        score += 0.25;
      }
    }
    
    if (textLower.includes('error') || textLower.includes('bug') || textLower.includes('issue')) {
      if (categoryLower.includes('error') || categoryLower.includes('bug') || categoryLower.includes('issue')) {
        score += 0.3;
      }
    }
    
    // Normalize score to 0-1 range
    score = Math.min(score, 1.0);
    scores.push([category, score]);
  }
  
  return scores;
}

// Export for testing
export { simulateClassification, calculateCategoryScores };