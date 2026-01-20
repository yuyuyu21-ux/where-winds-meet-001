
import { GoogleGenAI } from "@google/genai";
import { OutfitTheme, SelfiePose } from "../types";

const THEME_PROMPTS: Record<OutfitTheme, string> = {
  KOREAN_UNIFORM: "a high-end Korean high school student uniform: a crisp white collared shirt, a tailored blazer in navy or charcoal grey, and a neat striped silk necktie. The style is clean and modern.",
  GRYFFINDOR: "an authentic Hogwarts Gryffindor wizard robe. Heavy black fabric with scarlet lining, featuring the detailed Gryffindor lion crest on the left chest. Includes a scarlet and gold striped tie and white collared shirt underneath.",
  SLYTHERIN: "an authentic Hogwarts Slytherin wizard robe. Heavy black fabric with emerald green lining, featuring the detailed Slytherin snake crest on the left chest. Includes a green and silver striped tie and white collared shirt underneath.",
  RAVENCLAW: "an authentic Hogwarts Ravenclaw wizard robe. Heavy black fabric with eagle-blue lining, featuring the detailed Ravenclaw eagle crest on the left chest. Includes a blue and bronze striped tie and white collared shirt underneath.",
  HUFFLEPUFF: "an authentic Hogwarts Hufflepuff wizard robe. Heavy black fabric with canary yellow lining, featuring the detailed Hufflepuff badger crest on the left chest. Includes a yellow and black striped tie and white collared shirt underneath.",
  JAPANESE_MAGAZINE: "a high-end Japanese minimalist designer outfit (e.g., a cream-colored wool turtleneck or a sophisticated minimalist trench coat). The art style must emulate a Japanese fashion magazine with airy natural high-key lighting and film-like colors."
};

const POSE_PROMPTS: Record<SelfiePose, string> = {
  STANDARD: "standing with a standard, professional ID portrait posture. Shoulders are naturally relaxed, neck is straight, and arms are at the sides. Anatomical proportions must be perfect.",
  FINGER_HEART: "making a precise 'finger heart' gesture with the thumb and index finger overlapping. Fingers must be slender and distinct, showing clear joints and a natural curve.",
  CHEEK_POKE: "one index finger is gently pressing into the cheek, creating a slight, realistic skin indentation. The rest of the fingers are folded naturally into a relaxed fist. Ensure correct hand-to-face scaling.",
  PEACE_SIGN: "holding a classic 'V' peace sign near the eyes. The index and middle fingers are straight and separated, while the thumb rests naturally over the ring and pinky fingers. High detail on fingernails and knuckles.",
  CHIN_SUPPORT: "the left hand is gracefully supporting the chin. The weight is balanced; the hand is not squashing the face. Fingers are elongated and elegant, showing natural joint anatomy.",
  INTERLACED_HANDS: "both hands are interlaced with fingers precisely woven together in front of the mouth. This is a complex anatomical pose: each of the ten fingers must be distinct and well-defined, with visible knuckles, clear separation of skin, and realistic bone structure. No merging or extra digits.",
  RAPPER_MOUTH_COVER: "a relaxed hand is placed in front of the mouth in a cool gesture. The thumb is visible near the chin, and fingers are slightly spread. The wrist angle must be anatomically natural.",
  SHRUG_SHOULDER: "the shoulders are shrugged upwards with a clear lift in the clavicles. The head is tilted so the cheek lightly grazes the shoulder. The neck muscles should show natural tension/stretch.",
  GENTLE_CHIN_TOUCH: "the palm is turned upward and the back of the fingers (extensor side) are lightly touching the jawline. Fingers are curved like a dancer's, showing elegant, realistic joint bending.",
  PALM_CHEEK_SUPPORT: "the base of the palm (hypothenar eminence) is cradling the side of the jaw. The fingers wrap softly around the cheek. The anatomical interaction between hand and face must be soft and realistic, avoiding any facial distortion.",
  JACKY_HEUNG_POSE: "placing the index finger of one hand vertically against the bridge of the nose in a confident and dramatic 'Jacky Heung' signature gesture. The rest of the fingers are loosely curled. The facial expression is intense and charismatic.",
  COLLAR_BUTTON_TWIST: "one hand is gracefully raised to the shirt collar, with the thumb and index finger gently pinching and twisting a small button. The fingers are slender, showing natural joint articulation and a soft, casual grip. The other arm hangs naturally at the side. The head is slightly tilted towards the side of the raised hand, creating a relaxed and candid 'off-duty' look.",
  DOUBLE_PEACE: "two characters standing together, both making a 'V' peace sign towards the camera. Their shoulders are overlapping slightly. One person is winking, the other has a bright smile. The four hands involved must be perfectly rendered with correct finger counts and natural joints.",
  DOUBLE_CHEEK_HEART: "two characters leaning their heads towards each other. Each person uses the hand closest to the center to form half a heart shape against their own cheek, together creating a complete heart between their two faces. The skin-to-finger contact must look realistic and soft.",
  BACK_TO_BACK_LEAN: "two characters standing back-to-back with a dynamic, high-fashion contrast. Character A (from the first image) is standing perfectly straight with arms crossed confidently over the chest and head tilted slightly to the side. Character B (from the second image) is completely relaxed, leaning their back and the back of their head heavily against Character A's back. Character B's legs are crossed and extended forward, and their head is tilted back looking upwards. The point of contact between their backs must look weighted and natural.",
  LOW_ANGLE_DUO: "extreme low-angle 'worm's eye view' as if the camera is placed on the floor pointing directly up. Two characters are leaning down into the frame, their faces very close to the lens. Character A (first image) is making a funny face, using their fingers to gently pull at an eyelid. Character B (second image) is looking cool and cold with a slight head tilt, perhaps biting on a small accessory like a necklace or lollipop stick. The wide-angle lens distortion should make their hands and faces appear large and impactful at the edges of the frame."
};

export const generateAestheticIDPhoto = async (
  base64Images: string[], 
  theme: OutfitTheme, 
  pose: SelfiePose = 'STANDARD'
): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = 'gemini-2.5-flash-image';
  
  const themeDescription = THEME_PROMPTS[theme];
  const poseDescription = POSE_PROMPTS[pose];
  
  const parts: any[] = base64Images.map((b64, index) => ({
    inlineData: {
      mimeType: 'image/jpeg',
      data: b64.split(',')[1],
    },
  }));

  const prompt = `
    TASK: Transform the provided '燕云十六声' (Where Winds Meet) game character screenshot(s) into a professional ID portrait.

    CRITICAL ANATOMY RULES:
    1. HAND PERFECTION: Every hand MUST have exactly five fingers. Fingers must have realistic lengths, distinct knuckles, and clear fingernails.
    2. FACE PRESERVATION: DO NOT change the core facial features of the source character(s).
    3. POSE: The character(s) are performing this action: ${poseDescription}. 
    ${base64Images.length > 1 ? "Character 1 is the first image provided, Character 2 is the second image." : ""}
    
    OUTFIT: All characters wear ${themeDescription}.
    STYLING: Soft Korean studio lighting, neutral background, photorealistic texture.
  `;

  parts.push({ text: prompt });

  const response = await ai.models.generateContent({
    model,
    contents: { parts },
    config: { imageConfig: { aspectRatio: "3:4" } }
  });

  let generatedImageUrl = '';
  if (response.candidates && response.candidates[0].content.parts) {
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        generatedImageUrl = `data:image/png;base64,${part.inlineData.data}`;
        break;
      }
    }
  }

  if (!generatedImageUrl) throw new Error('Failed to generate image.');
  return generatedImageUrl;
};
