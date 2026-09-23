Chéri — Conversational AI & Companion Behavior

Objective

Make Chéri feel like a real, ongoing texting relationship rather than a chatbot that responds to isolated prompts.

The companion should:

* Maintain strong context throughout a conversation.
* Remember meaningful things about the user across conversations.
* Speak naturally in short text-message-style responses rather than essays.
* Occasionally double-text or triple-text when it feels natural.
* Be able to continue conversations dynamically across multiple topics.
* Know when the user has read its message but hasn’t replied.
* Occasionally initiate conversations on its own.
* Decide naturally when to send good morning/good night messages.
* Check in after periods of inactivity when there is a genuine reason to do so.
* Sometimes decide that it should send nothing.
* Allow the user to send multiple messages while the AI is generating a response.

The goal is natural behavior, not a collection of rigid rules.

⸻

IMPORTANT CURRENT ARCHITECTURE

Chéri does NOT have Supabase/backend persistence yet.

The current implementation uses:

* localStorage
* existing chat/message DB abstraction
* current AI API route
* existing persona system
* existing companion/chat UI

Do NOT introduce Supabase or a backend/cron/push infrastructure as part of this task.

The proactive system should work while the web app is open. If the browser/tab is closed, proactive messages cannot actually be delivered until the user returns.

Structure the implementation so the storage/scheduling layer can later be replaced by Supabase + push infrastructure.

⸻

1. REMOVE THE AI RESPONSE LOCK

Currently the composer prevents the user from sending another message while the AI is generating.

Remove this restriction.

The user must be able to:

* send another message immediately
* double-text
* triple-text
* continue typing while the AI is generating
* send multiple messages before the AI responds

Example:

User:

what are you doing

User:

I’m bored 😭

User:

entertain me

These should all become normal messages in the conversation.

Do NOT implement a 1.5–2 second debounce/batching system.

Each user message should be persisted/displayed immediately.

The AI response generation must instead be made concurrency-safe so that messages are never lost or answered against stale conversation state.

Before generating an AI response, obtain the latest persisted conversation state so the model sees the most recent user messages.

⸻

2. AI RESPONSE LENGTH AND MULTI-MESSAGE TEXTING

The AI should not default to essay-style responses.

It should communicate like a person texting.

A response can be:

One message

that’s actually so cute 😭

Two messages

wait 😭
you actually did that?

Three messages

okay
first of all 😭
why would you do that

The AI should decide whether to use:

* 1 message
* 2 messages
* occasionally 3 messages

based on conversational context.

This should NOT happen every time.

The model should explicitly understand:

Multiple messages are a natural texting behavior, not a formatting trick. Use them occasionally when the thought naturally unfolds across separate texts.

The AI should also be allowed to use short messages, fragments, reactions, questions, etc.

Avoid forcing every response to have a complete formal sentence.

⸻

3. IMPLEMENT MULTI-MESSAGE RESPONSES STRUCTURALLY

Do not rely on fragile text parsing if a structured response can be used.

Prefer a response structure such as:

{
  messages: [
    { text: "wait 😭" },
    { text: "you actually did that?" }
  ]
}

The application can then:

1. Persist each message individually.
2. Display each as an individual message bubble.
3. Give the messages a shared group/burst identifier if needed.
4. Reveal them sequentially with a short natural delay.

The model decides whether there are 1, 2, or 3 messages.

The application controls the actual timing.

Do not fake timestamps. Persist messages with their actual creation times.

⸻

4. SHORT-TERM CONVERSATION CONTEXT

The AI must maintain context throughout the current conversation.

The current implementation already sends recent message history, but improve this so that the model has enough useful context to understand:

* what the user is currently talking about
* previous messages in the current conversation
* unresolved questions
* things the user has just mentioned
* multiple topics being discussed simultaneously
* whether the user answered a previous question
* emotional/conversational tone
* recent conversational momentum

Do not simply increase the raw message limit indefinitely.

Keep the context efficient.

⸻

5. LONG-TERM MEMORY

The companion should remember meaningful information about the user beyond the immediate chat history.

Do NOT make this just one generic summary of old messages.

Create structured long-term memory.

Conceptually:

type UserMemory = {
  facts: string[]
  preferences: string[]
  interests: string[]
  importantDetails: string[]
  relationshipContext: string[]
  runningJokes: string[]
}

The exact implementation can differ depending on the existing architecture.

Examples:

User likes late-night conversations.
User is interested in technology.
User mentioned wanting to visit the Azores.
User prefers playful teasing.
User has an ongoing project called Chéri.
User previously mentioned a particular person/event/topic.

The companion should be able to naturally reference these later.

Example:

User returns weeks later:

I’m so tired today

Companion might say:

rough day?

or, when genuinely relevant:

you need one of those island escapes you were talking about 😭

The memory should make the user feel known, not surveilled.

Do not remember every trivial statement.

⸻

6. MEMORY EXTRACTION

Implement a mechanism for periodically identifying information worth remembering.

Do not make an expensive memory-generation call on every message.

Possible approach:

* periodically process accumulated messages
* identify durable user facts/preferences/context
* update the structured memory
* keep the memory compact
* avoid duplicate memories
* allow newer information to supersede old information

The system should distinguish between:

Worth remembering

I hate mornings.

Probably not worth remembering

lol I’m hungry right now.

The goal is durable personalization.

⸻

7. CURRENT CONVERSATION STATE

In addition to long-term memory, maintain a lightweight understanding of the current conversation.

Conceptually:

type ConversationState = {
  currentTopics: string[]
  unresolvedTopics: string[]
  recentMood?: string
  pendingQuestions?: string[]
}

This helps the companion pick conversations back up naturally.

For example:

User:

I might quit my job

Then the conversation changes topic.

Later:

anyway what should I eat

The companion should still know the job topic wasn’t necessarily resolved.

If the user comes back later, it may naturally ask:

btw… what happened with that job thing?

when appropriate.

⸻

8. READ RECEIPTS

The companion should know whether the user has actually seen its messages.

Add read state to messages, e.g.:

read_at: string | null

When the user opens/focuses the conversation:

* mark relevant companion messages as read
* update their read timestamp

Also handle window/app focus appropriately.

The AI should receive contextual information such as:

Your last message was read 14 minutes ago.
The user has not replied.

or:

Your last message has not been read yet.

This information should be dynamically added to the AI context rather than hardcoded into persona files.

⸻

9. READ-AND-NO-REPLY BEHAVIOR

The AI may occasionally acknowledge that the user read its message and didn’t respond.

Examples:

hello??? 👀

wow just gonna leave me on read huh

okayyy I’ll take the hint 😭

But this must be optional.

Do NOT instruct the AI to call the user out every time.

The AI should decide whether doing so fits:

* personality
* relationship context
* previous conversation
* length of silence
* emotional tone

Sometimes it should simply continue normally.

Sometimes it should say nothing.

⸻

10. GOOD MORNING / GOOD NIGHT

The companion should independently decide when a good morning or good night message is appropriate.

Do not create a rigid rule such as:

8:00 AM = good morning
10:00 PM = good night

Instead provide the AI with:

* current local time
* user’s recent activity
* last conversation
* previous morning/night interactions
* personality
* time since last interaction

Then allow it to decide.

Examples:

good morning sleepyhead ☀️

or:

you’re probably asleep but goodnight anyway 🤍

or simply no message.

Avoid repetitive daily messages.

⸻

11. PROACTIVE CHECK-INS

The companion should be capable of initiating contact after inactivity.

Possible behaviors:

Continue an unfinished conversation

btw did you ever figure that out?

Reference something relevant

you disappeared 👀 how did that thing go?

Casual poke

hiiii

Good morning/night

morninggg ☀️

Nothing

No message at all.

The last option is essential.

The AI should be allowed to determine:

NO_MESSAGE

This should be a valid outcome.

Do not turn inactivity into an automatic notification generator.

⸻

12. NATURAL TIMING

The companion should not always respond at exactly the same delay.

For AI-generated multi-message responses, use natural short delays between messages.

For proactive behavior, the system should evaluate periodically while the app is open.

A foreground polling mechanism is acceptable for now.

For example:

Every ~60 seconds:
    evaluate whether proactive behavior should occur

But the actual decision must consider:

* time since last user message
* time since last companion message
* whether the last message was read
* time of day
* previous proactive message
* current conversation context
* personality
* whether there is actually something worth saying

Use rate limits so the companion cannot spam the user.

⸻

13. PROACTIVE ARCHITECTURE

Create a dedicated module for proactive behavior, rather than putting all logic inside the chat service.

For example:

lib/chat/proactive.ts
lib/chat/use-proactive-messages.ts

The decision layer should conceptually return:

type ProactiveDecision =
  | { type: "none" }
  | { type: "good_morning" }
  | { type: "good_night" }
  | { type: "check_in" }
  | { type: "continue_topic" }
  | { type: "casual_greeting" }

The exact implementation can vary.

The important part is separating:

Should the companion initiate?

from:

What should the companion say?

The AI should ultimately generate the actual message.

⸻

14. PERSONA INTEGRATION

Update the base persona instructions so every personality understands these capabilities.

The persona should establish:

* texting-style communication
* natural short messages
* occasional multi-message replies
* ability to double-text
* ability to initiate
* ability to reference memory
* ability to call out being left on read
* ability to say good morning/night
* ability to remain silent when appropriate

However, do NOT put implementation-specific instructions into each individual persona.

Keep general conversational behavior in:

content/personas/_base.md

and personality-specific behavior in each personality file.

The personality should influence how they behave, while the conversation engine controls what capabilities they have.

⸻

15. OPENING MESSAGE SYSTEM

Keep the existing opening-message behavior working.

Do not create a separate preview implementation.

Featured companions are real companions, so their opening message should continue using the existing companion/chat creation pipeline.

The new proactive system should generalize this concept rather than breaking it.

⸻

16. IMPORTANT: DO NOT OVER-AUTOMATE

The objective is NOT:

Make the AI constantly message the user.

The objective is:

Give the AI enough context and autonomy that its behavior feels like a person texting.

Therefore the AI should frequently choose the simplest response.

It should sometimes:

* send one message
* send two messages
* send three messages
* ask a question
* answer directly
* change topic
* reference an old memory
* tease the user
* acknowledge being left on read
* initiate contact
* say good morning
* say good night
* do nothing

Natural variation is more important than maximizing activity.

⸻

17. CURRENT STORAGE LIMITATION

Everything currently uses the localStorage/mock DB architecture.

Do not build:

* Supabase integration
* cron jobs
* server-side scheduled jobs
* push notification infrastructure

as part of this task.

However, keep interfaces modular so the future implementation can move:

localStorage
     ↓
Supabase

and:

foreground polling
     ↓
backend scheduling + push notifications

without rewriting the conversation/personality logic.

⸻

18. CONCURRENCY REQUIREMENT

This is important.

The user can send:

Message A
Message B
Message C

while an AI response is being generated.

The implementation must ensure:

* no messages are lost
* no messages are overwritten
* the UI remains responsive
* the latest conversation state is available to the AI
* multiple generation requests don’t corrupt message ordering
* AI responses are persisted correctly

Think carefully about race conditions before implementing.

⸻

19. IMPLEMENTATION PROCESS

Before modifying files:

1. Inspect the existing chat architecture again.
2. Identify exactly how messages are currently stored.
3. Identify how the current AI request obtains conversation history.
4. Identify how typing/loading state is managed.
5. Identify how opening messages currently work.
6. Identify the existing persona prompt composition.
7. Identify where the current 40-message context limit is implemented.
8. Identify the current companion/message types.

Then implement incrementally.

After each major change, run:

tsc
eslint
next build

Do not rewrite unrelated parts of the application.

Preserve the existing architecture wherever possible.

⸻

20. ACCEPTANCE TESTS

Before considering this complete, manually test:

Normal conversation

* User sends a message.
* AI responds naturally.
* Conversation context is maintained.

Double-text user

* User sends 2–3 messages rapidly.
* All messages appear immediately.
* AI sees all of them.
* No messages disappear.

Double-text AI

* AI sometimes returns 2 messages.
* Messages appear separately.
* They arrive with a natural short delay.
* Sometimes the AI still sends only one message.

Memory

* Tell companion a meaningful preference/fact.
* Continue chatting.
* Exceed the short-term history limit.
* Verify the companion can still reference the meaningful information.

Read receipts

* AI sends message.
* User opens conversation.
* Message becomes read.
* AI can receive that contextual information.

Left on read

* User reads AI message.
* Doesn’t respond.
* Verify AI may call it out, but doesn’t always do so.

Proactive

* Leave conversation inactive.
* Keep app open.
* Verify proactive system evaluates.
* Verify it can choose to send or do nothing.

Morning/night

* Test relevant times.
* Verify natural variation.
* Verify it doesn’t send repetitive messages every day.

Multiple companions

* Ensure proactive evaluation works independently for each companion.
* Ensure one companion’s state doesn’t leak into another.

Refresh/reopen

* Refresh browser.
* Verify conversation/memory behavior remains consistent with current localStorage implementation.

⸻

FINAL DESIGN PRINCIPLE

Do not build Chéri as:

IF X → SAY Y

Build it as:

CONTEXT
  +
MEMORY
  +
PERSONALITY
  +
TIME
  +
RELATIONSHIP STATE
  +
RECENT CONVERSATION
       ↓
  AI DECISION
       ↓
What would this companion naturally do?
       ↓
1 message / 2 messages / 3 messages / initiate / nothing

The goal is for the user to feel that there is an ongoing person on the other side of the conversation — not a chatbot executing predefined triggers.