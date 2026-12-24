import { useState, useRef, useEffect } from "react";
import { Bot, Sparkles, Send, RefreshCw, User, Zap, ChevronDown, ChevronUp, Apple, Dumbbell, ShieldAlert, HeartPulse, Flame, Target } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface AIChatBotProps {
  displayName?: string;
  weightKg?: number;
  heightCm?: number;
  fitnessLevel?: string;
  conditions?: string[];
  activeProgramTitle?: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

const PROMPT_CHIPS = [
  { label: "🥗 Personalized Diet Plan", icon: Apple, query: "Can you recommend a personalized daily diet and meal plan based on my fitness profile?" },
  { label: "🏋️ Best Home Workouts", icon: Dumbbell, query: "What are the best home exercises for my fitness level to build strength and burn calories?" },
  { label: "🛡️ Protect Joints & Form", icon: ShieldAlert, query: "How should I modify exercises to protect my joints and maintain perfect AI form score?" },
  { label: "⚡ 10-Min Fat Burn", icon: Zap, query: "Give me a quick 10-minute high-intensity home workout plan for today." },
  { label: "🎯 Calculate My Macros", icon: Target, query: "Calculate my exact daily calorie and protein target based on my weight and height." },
  { label: "🧘 Knee & Back Safety", icon: HeartPulse, query: "How do I fix knee pain and lower back strain during workouts?" },
];

export function AIChatBot(props: AIChatBotProps) {
  const { displayName = "Athlete", weightKg, heightCm, fitnessLevel = "beginner", conditions = [] } = props;
  const [expanded, setExpanded] = useState(true);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  const initialGreeting = `Hey ${displayName}! 👋 I'm your PoseFit AI Coach. I specialize in real-time form correction, personalized nutrition & macros, joint rehabilitation, and custom home workout programming. Ask me anything!`;

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "m-0",
      role: "assistant",
      content: initialGreeting,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  useEffect(() => {
    // Only scroll within the messages container — NOT the whole page
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, isTyping]);

  // Comprehensive AI response generator with deep fitness, biomechanics & nutrition intelligence
  const generateResponse = (userQuery: string): string => {
    const q = userQuery.toLowerCase().trim();
    const condList = conditions.length > 0 ? conditions.join(", ") : "no reported joint sensitivities";
    const w = weightKg || 70;
    const h = heightCm || 172;

    // Estimated BMR (Mifflin-St Jeor formula)
    const bmr = Math.round(10 * w + 6.25 * h - 5 * 25 + 5);
    const maintenanceTdee = Math.round(bmr * 1.4);
    const fatLossCalories = Math.round(maintenanceTdee - 450);
    const muscleGainCalories = Math.round(maintenanceTdee + 350);
    const targetProtein = Math.round(w * 1.8);
    const waterLiters = (w * 0.035).toFixed(1);

    // 1. MACROS & CALORIE CALCULATIONS
    if (q.includes("macro") || q.includes("calculate") || q.includes("bmr") || q.includes("tdee") || q.includes("how many calorie") || q.includes("intake")) {
      return `📊 **Personalized Macro & Calorie Blueprint for ${displayName}**
*(Calculated for ${w}kg bodyweight & ${h}cm height)*

• **Basal Metabolic Rate (BMR):** ~${bmr} kcal/day
• **Daily Maintenance (TDEE):** ~${maintenanceTdee} kcal/day

🎯 **Goal Targets:**
1. **Fat Loss (Caloric Deficit):** **${fatLossCalories} kcal/day**
   • Protein: **${targetProtein}g** (35%)
   • Carbs: **${Math.round((fatLossCalories * 0.4) / 4)}g** (40%)
   • Healthy Fats: **${Math.round((fatLossCalories * 0.25) / 9)}g** (25%)

2. **Lean Muscle Building:** **${muscleGainCalories} kcal/day**
   • Protein: **${Math.round(w * 2.0)}g**
   • Carbs: **${Math.round((muscleGainCalories * 0.45) / 4)}g**
   • Healthy Fats: **${Math.round((muscleGainCalories * 0.25) / 9)}g**

💧 **Hydration Goal:** Drink **${waterLiters} Liters** of water daily to maintain cellular hydration and muscular output.`;
    }

    // 2. DIET & MEAL PLANS (Vegetarian / Non-Veg / General)
    if (q.includes("diet") || q.includes("meal") || q.includes("nutrition") || q.includes("eat") || q.includes("food") || q.includes("protein") || q.includes("veg")) {
      const isVeg = q.includes("veg") || q.includes("plant") || q.includes("paneer");

      return `🥗 **Customized Daily Nutrition & Meal Plan for ${displayName}**
Target: **~${maintenanceTdee} kcal** | **${targetProtein}g Protein**

**🍳 1. Breakfast (High-Protein Energy Starter):**
${isVeg ? "• 300g Sautéed Paneer or Tofu Bhurji with spinach & bell peppers\n• 2 slices whole wheat toast + 1 tbsp chia seeds\n• Green tea or black coffee" : "• 3 Whole Eggs + 2 Egg Whites scrambled with spinach & mushrooms\n• 1 slice sourdough or whole grain toast with 1/3 avocado\n• Black coffee or green tea"}

**🍱 2. Lunch (Sustained Muscle Fuel):**
${isVeg ? "• 1.5 cups cooked Chickpeas / Dal / Black beans\n• 1 cup Brown rice or 2 multigrain rotis\n• Large bowl of raw cucumber, carrot & tomato salad + lemon" : "• 180g Grilled Chicken Breast or White Fish fillet\n• 1 cup Quinoa or Brown Rice\n• 1 bowl steamed broccoli & roasted zucchini with olive oil"}

**🍎 3. Pre-Workout Snack (45–60 mins before PoseFit):**
• 1 medium Banana + 1 tbsp Peanut/Almond butter
• 200ml tender coconut water or a pinch of pink salt in water

**🍲 4. Dinner (Recovery & Muscle Synthesis):**
${isVeg ? "• Grilled Tofu or Paneer Tikka (150g) with stir-fried vegetables\n• 1 bowl Greek yogurt or low-fat curd\n• Warm golden turmeric milk before bed" : "• 180g Baked Salmon, Tuna, or lean Chicken breast\n• Large tossed vegetable salad with pumpkin seeds & balsamic vinegar"}

💡 **AI Coach Pro Tip:** Distribute your protein evenly across 3–4 meals for maximum muscle protein synthesis!`;
    }

    // 3. SQUAT FORM & TECHNIQUE
    if (q.includes("squat") || q.includes("knee caving") || q.includes("valgus") || q.includes("depth")) {
      return `🏋️ **Mastering the Squat with AI Form Accuracy**

**Key Biomechanical Checkpoints:**
1. **Foot Stance:** Shoulder-width apart, toes flared outward at 15–30°.
2. **Knee Tracking:** As you descend, actively push your knees out in the direction of your toes. *Never let knees cave inward (valgus collapse).*
3. **Hip Hinge:** Sit your hips down and back simultaneously, keeping your weight balanced through mid-foot and heels.
4. **Depth:** Aim for hips below parallel (hip crease lower than top of knees) for full glute and quad activation.
5. **Torso Posture:** Keep chest high, eyes fixed forward, and core braced like you're about to take a punch.

🎯 **Common AI Fault:** *\"Knee Cave\"* — Fix this by looping a mini-resistance band above your knees during bodyweight warm-ups.`;
    }

    // 4. PUSH-UP & UPPER BODY FORM
    if (q.includes("pushup") || q.includes("push-up") || q.includes("chest") || q.includes("elbow")) {
      return `💪 **Perfect Push-Up Biomechanics & Form Guide**

**The 5 Rules of an Elite Push-Up:**
1. **Elbow Angle:** Keep elbows at a **45-degree angle** relative to your torso (arrow shape). *Never flare elbows out at 90° (T-shape) — this impinges the shoulder joint.*
2. **Body Line:** Create a straight line from crown of head to heels. Squeeze glutes and engage quads to prevent hips from sagging.
3. **Scapular Movement:** At the top, push the floor away (scapular protraction). On descent, allow shoulder blades to naturally retract.
4. **Full Range:** Lower until your chest gently hovers 2 inches from the floor, then press through palms to full lockout.
5. **Tempo:** 2 seconds down, 1 second pause at the bottom, explosive drive up.

🔥 **Progression:** If standard push-ups feel tough, perform Incline Push-Ups with hands on a bench rather than knee push-ups to preserve core line mechanics!`;
    }

    // 5. JOINT REHAB & INJURY PREVENTION
    if (q.includes("protect") || q.includes("joint") || q.includes("knee") || q.includes("back") || q.includes("pain") || q.includes("strain") || q.includes("injury")) {
      return `🛡️ **Joint Protection & Injury Prevention Protocol**
*(Customized for your status: ${condList})*

**1. Knee Joint Protection:**
• **Strengthen VMO:** Add 30s Wall Sits and Terminal Knee Extensions to stabilize the patella.
• **Glute Activation:** 15 slow Glute Bridges before lower body sessions wake up the gluteus medius, stopping knee collapse.
• Avoid letting knees shoot excessively past toes on lunges.

**2. Lumbar Spine (Lower Back) Care:**
• Practice the **\"Bird-Dog\"** and **\"Deadbug\"** — they train anti-extension stability without spinal compression.
• When squatting, stop descent at the point where your pelvis begins to tuck under (the \"butt wink\").
• Keep your abdominal wall braced 360° during every repetition.

**3. Shoulder Rotator Cuff Safety:**
• Warm up with Arm Circles, Scapular Wall Slides, and Face Pulls with a resistance band.
• Avoid behind-the-neck presses or jerky overhead motions.

⚠️ *Listen to your body:* If an exercise causes sharp joint pain (different from muscular burn), stop immediately and substitute with isometric holds!`;
    }

    // 6. FAT LOSS & CARDIO
    if (q.includes("fat") || q.includes("burn") || q.includes("weight loss") || q.includes("hiit") || q.includes("10-min") || q.includes("cardio")) {
      return `⚡ **10-Minute High-Efficiency Metabolic Circuit**
*(Burns ~90–120 kcal & stimulates post-exercise oxygen consumption)*

**Format:** 35s High Intensity / 15s Active Recovery · 2 Full Rounds

1. **Jumping Jacks / High Knees** (35s) — Elevates heart rate and mobilizes ankles.
2. **Prisoner Squats** (35s) — Hands behind head, chest tall, fast controlled cadence.
3. **Mountain Climbers** (35s) — High plank knee drives engaging lower abs & shoulders.
4. **Glute Bridge Hold + Pulses** (35s) — Ignites posterior chain without spinal stress.
5. **Burpees (or Step-Backs)** (35s) — Full body conditioning drive.

💡 **Fat Loss Secret:** Increase your daily **NEAT** (Non-Exercise Activity Thermogenesis) by aiming for 8,000–10,000 steps daily in addition to your PoseFit workouts!`;
    }

    // 7. WORKOUT SPLIT & PROGRAMMING
    if (q.includes("workout") || q.includes("routine") || q.includes("plan") || q.includes("schedule") || q.includes("split") || q.includes("program")) {
      return `🏋️ **Optimal Weekly Training Blueprint for ${displayName}**
Fitness Level: **${fitnessLevel.toUpperCase()}**

**📅 Recommended 4-Day Home Split:**
• **Monday (Lower Body & Core):** Bodyweight Squats, Reverse Lunges, Glute Bridges, Plank (4 sets each)
• **Tuesday (Upper Body Strength):** Standard/Incline Push-Ups, Diamond Push-Ups, Superman holds, Shoulder Taps
• **Wednesday (Active Recovery):** 30-min brisk walk, hamstring & hip flexor mobility stretches
• **Thursday (Cardio & Metabolic Core):** Mountain Climbers, Russian Twists, High Knees, Squat Jumps
• **Friday (Full Body AI Conditioning):** 20-min mixed session on PoseFit with live form coaching
• **Saturday & Sunday:** Rest, recovery, light walk

💡 *Remember:* PoseFit automatically logs your reps, sets, calories, and average form score in your **History** tab so you can monitor progressive overload!`;
    }

    // 8. CAMERA & AI COACHING TIPS
    if (q.includes("camera") || q.includes("tracking") || q.includes("score") || q.includes("pose") || q.includes("skeleton") || q.includes("angle")) {
      return `📷 **Optimizing Your AI Camera Tracking for 100% Form Scores**

1. **Camera Distance:** Place your phone/webcam **2 to 2.5 meters (7–8 feet)** away.
2. **Camera Height:** Position your camera at approximately **waist or hip height** rather than on the floor.
3. **Full Visibility:** Ensure your head, hands, and feet remain inside the camera frame throughout the entire movement.
4. **Lighting:** Have a light source in front of you (facing you). Avoid bright windows or backlighting behind your body.
5. **Clothing:** Contrasting, form-fitting workout clothes allow MediaPipe's 33 skeletal landmarks to track joint angles with sub-millimeter precision!`;
    }

    // 9. SUPPLEMENTS & RECOVERY
    if (q.includes("supplement") || q.includes("creatine") || q.includes("whey") || q.includes("sleep") || q.includes("recovery") || q.includes("soreness")) {
      return `💊 **Evidence-Based Recovery & Supplement Guide**

**Top 3 Science-Backed Supplements:**
1. **Creatine Monohydrate:** 3–5g daily at any time. Increases intramuscular phosphocreatine for greater strength, power output, and cell hydration.
2. **Whey / Plant Protein Isolate:** 1 scoop (25g protein) post-workout if you struggle to meet your ${targetProtein}g daily goal through whole foods alone.
3. **Electrolytes & Magnesium:** 200–300mg Magnesium Glycinate at night reduces muscle cramps and enhances deep REM sleep.

🛌 **Muscle Recovery Rule:** Muscle tissue doesn't grow during workouts — it grows during deep sleep! Aim for 7.5–8.5 hours of sleep nightly for optimal hormone balance and CNS recovery.`;
    }

    // 10. INTELLIGENT CONTEXTUAL FALLBACK
    return `💪 **PoseFit AI Coaching Insight for ${displayName}**

Regarding \"*${userQuery}*\":

1. **Mechanical Alignment:** Every exercise requires maintaining a neutral spine, steady core bracing, and controlled eccentric descent (2 seconds down, 1 second drive).
2. **Personalized Target:** At **${w}kg**, your daily baseline is **~${targetProtein}g protein** and **${maintenanceTdee} kcal** for maintenance.
3. **Form Over Speed:** PoseFit's real-time AI audio coach rewards high form score (>85%) — controlled execution stimulates more muscle recruitment than fast, sloppy reps.

Ask me anytime to:
• **\"Calculate my macros for fat loss\"**
• **\"Give me a vegetarian high-protein diet\"**
• **\"How do I fix my squat form?\"**
• **\"Build a 4-day workout plan\"**`;
  };

  const handleSend = (textToSend?: string) => {
    const query = textToSend || input;
    if (!query.trim()) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: "user",
      content: query.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput("");
    setIsTyping(true);

    setTimeout(() => {
      const responseText = generateResponse(query);
      const aiMsg: Message = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: responseText,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, aiMsg]);
      setIsTyping(false);
    }, 450);
  };

  const handleClear = () => {
    setMessages([
      {
        id: `m-${Date.now()}`,
        role: "assistant",
        content: initialGreeting,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
  };

  return (
    <section className="rounded-3xl border border-primary/30 bg-gradient-to-br from-black/90 via-card/80 to-black/95 backdrop-blur-xl p-4 space-y-3.5 shadow-2xl overflow-hidden relative">
      <div className="absolute -top-24 -right-24 h-48 w-48 rounded-full bg-primary/20 blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-2xl bg-gradient-primary text-black grid place-items-center glow-primary shrink-0">
            <Bot className="h-5 w-5 fill-current" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-display font-bold text-base leading-none">PoseFit AI Coach</h3>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/20 px-2 py-0.5 text-[9px] font-bold text-primary uppercase tracking-wider">
                <Sparkles className="h-2.5 w-2.5 fill-primary" /> Active
              </span>
            </div>
            <p className="text-[11px] text-white/50 mt-0.5">Deep nutrition, workout plans & biomechanics advisor</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={handleClear}
            title="Clear Chat"
            className="h-8 w-8 rounded-full bg-white/5 hover:bg-white/10 grid place-items-center text-white/60 hover:text-white transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setExpanded(!expanded)}
            className="h-8 w-8 rounded-full bg-white/5 hover:bg-white/10 grid place-items-center text-white/60 hover:text-white transition-colors"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <>
          {/* Quick Prompt Chips */}
          <div className="-mx-4 px-4 flex gap-2 overflow-x-auto scrollbar-none pb-1 pt-0.5">
            {PROMPT_CHIPS.map((chip, i) => (
              <button
                key={i}
                onClick={() => handleSend(chip.query)}
                disabled={isTyping}
                className="shrink-0 rounded-xl bg-white/5 border border-white/10 hover:border-primary/50 hover:bg-primary/10 px-3 py-1.5 text-xs text-white/85 font-medium transition-all active:scale-95 flex items-center gap-1.5"
              >
                <span>{chip.label}</span>
              </button>
            ))}
          </div>

          {/* Messages Feed */}
          <div ref={messagesContainerRef} className="space-y-3 max-h-80 overflow-y-auto pr-1 scrollbar-none pt-1">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2.5 text-xs ${
                  msg.role === "user" ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <div
                  className={`h-7 w-7 rounded-xl shrink-0 grid place-items-center text-[10px] font-bold ${
                    msg.role === "user"
                      ? "bg-white/15 text-white border border-white/20"
                      : "bg-primary text-black"
                  }`}
                >
                  {msg.role === "user" ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5 fill-black" />}
                </div>

                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 space-y-1 ${
                    msg.role === "user"
                      ? "bg-primary text-black font-medium rounded-tr-xs"
                      : "bg-white/[0.06] border border-white/10 text-white/90 rounded-tl-xs leading-relaxed"
                  }`}
                >
                  <div className="whitespace-pre-line">{msg.content}</div>
                  <div
                    className={`text-[9px] text-right ${
                      msg.role === "user" ? "text-black/60" : "text-white/40"
                    }`}
                  >
                    {msg.timestamp}
                  </div>
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex items-center gap-2 text-xs text-white/50 pl-1">
                <div className="h-6 w-6 rounded-lg bg-primary/20 grid place-items-center text-primary">
                  <Sparkles className="h-3 w-3 animate-spin" />
                </div>
                <span>AI Coach is analyzing…</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Input Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 pt-1"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about diet, macros, squat form, joint safety…"
              disabled={isTyping}
              className="flex-1 h-11 rounded-2xl bg-white/5 border border-white/15 px-3.5 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/60 transition-all"
            />
            <Button
              type="submit"
              disabled={!input.trim() || isTyping}
              className="h-11 w-11 rounded-2xl bg-gradient-primary text-black hover:opacity-90 disabled:opacity-30 grid place-items-center shrink-0 glow-primary transition-transform active:scale-95"
            >
              <Send className="h-4 w-4 fill-current" />
            </Button>
          </form>
        </>
      )}
    </section>
  );
}
