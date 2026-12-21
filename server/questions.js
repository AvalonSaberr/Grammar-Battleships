/*
 * QUESTION DECKS SEED
 *
 * Pre-existing placeholder/community decks have been replaced with the 5 quiz decks
 * (100 questions total) across all 4 supported question formats:
 *   - "objective"  (Objective Question: Multiple Choice A/B/C/D)
 *   - "fill-blank" (Subjective Question: Fill in the Blank)
 *   - "builder"    (Build Sentence in Correct Order: Word Tiles)
 *   - "spot-error" (Click the Error in a Sentence: Interactive Words)
 */
const NOW = 1797832800000;

export default [
  {
    id: 'parts-of-speech',
    name: 'Parts of Speech',
    author: 'Grammar Battleships',
    global: true,
    updatedAt: NOW,
    questions: [
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which part of speech is the word "beautiful" in the sentence below? "The girl has a beautiful dress."',
        options: ['Noun', 'Adjective', 'Verb', 'Adverb'],
        answer: 1,
        explanation: 'An adjective describes a noun. Here, "beautiful" describes the noun "dress".'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which word is a noun?',
        options: ['Run', 'Quickly', 'Teacher', 'Beautiful'],
        answer: 2,
        explanation: 'A noun names a person, place, thing, or idea. "Teacher" is a person ("run" is a verb, "quickly" is an adverb, "beautiful" is an adjective).'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'What is the verb in this sentence? "Azim plays football every evening."',
        options: ['Azim', 'Plays', 'Football', 'Evening'],
        answer: 1,
        explanation: 'A verb expresses an action or state of being. "Plays" is the action performed by Azim.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which word is an adverb?',
        options: ['Slowly', 'Happy', 'Table', 'Jump'],
        answer: 0,
        explanation: 'An adverb modifies a verb, adjective, or another adverb, often ending in -ly to show how an action is done.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which of the following is a pronoun?',
        options: ['School', 'They', 'Eat', 'Blue'],
        answer: 1,
        explanation: 'A pronoun takes the place of a noun. "They" replaces a group of people or things.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which part of speech describes a noun?',
        options: ['Verb', 'Adverb', 'Adjective', 'Pronoun'],
        answer: 2,
        explanation: 'Adjectives are words used to describe or modify nouns (e.g., color, size, or quality).'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which word is a preposition?',
        options: ['Under', 'Happy', 'Sing', 'She'],
        answer: 0,
        explanation: 'A preposition shows the relationship between a noun or pronoun and another word, often indicating location or position.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which of these words is a conjunction?',
        options: ['And', 'Beautiful', 'Quickly', 'Cat'],
        answer: 0,
        explanation: 'A conjunction connects words, phrases, or clauses. "And" is a coordinating conjunction.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which word is an interjection?',
        options: ['Wow!', 'Table', 'Walk', 'Because'],
        answer: 0,
        explanation: 'An interjection expresses sudden emotion or feeling and is often followed by an exclamation mark.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'What is the part of speech of the word "and"?',
        options: ['Noun', 'Conjunction', 'Adjective', 'Verb'],
        answer: 1,
        explanation: '"And" is used to join words, phrases, or clauses together.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Choose the correct adjective to complete the sentence: "The __________ cat is sleeping."',
        options: ['Beautiful', 'Man', 'Many', 'Comfortably'],
        answer: 0,
        explanation: '"Beautiful" is an adjective that describes the singular noun "cat" ("man" is a noun, "many" is used for plural nouns, and "comfortably" is an adverb).'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Choose the correct verb: "My mother __________ delicious food."',
        options: ['Happily', 'Cooks', 'Beautiful', 'Tasting'],
        answer: 1,
        explanation: '"Cooks" is the present-tense action verb that agrees with the singular subject "My mother".'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Choose the correct pronoun: "__________ am a student."',
        options: ['He', 'They', 'I', 'We'],
        answer: 2,
        explanation: 'The verb "am" only pairs with the first-person singular pronoun "I".'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Choose the correct preposition: "The book is __________ the table."',
        options: ['On', 'Happy', 'Quickly', 'Eat'],
        answer: 0,
        explanation: '"On" is a preposition that shows the position of the book relative to the table.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Choose the correct adverb: "Aqif sings __________."',
        options: ['Beautiful', 'Beautifully', 'Beauty', 'Beautify'],
        answer: 1,
        explanation: 'An adverb is needed to describe how Aqif sings (modifying the verb "sings"). "Beautifully" is the adverb form.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which sentence contains an interjection?',
        options: ['I like apples.', 'Wow! That is amazing!', 'She walks to school.', 'He is my brother.'],
        answer: 1,
        explanation: '"Wow!" is an interjection expressing surprise and excitement.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which word is a noun in this sentence? "The little Umar kicked the ball."',
        options: ['Little', 'Kicked', 'Umar', 'The'],
        answer: 2,
        explanation: '"Umar" is a proper noun (the name of a person). ("Little" is an adjective, "kicked" is a verb, and "the" is an article.)'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'What is the adjective in this sentence? "She has a red bag."',
        options: ['She', 'Has', 'Red', 'Bag'],
        answer: 2,
        explanation: '"Red" is an adjective because it describes the color of the noun "bag".'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which sentence contains a conjunction?',
        options: ['I like tea and coffee.', 'He runs quickly.', 'She is beautiful.', 'They play football.'],
        answer: 0,
        explanation: 'The word "and" is a conjunction joining the two nouns "tea" and "coffee".'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'What is the adverb in this sentence? "Adam answered the question incorrectly."',
        options: ['Adam', 'Answered', 'Question', 'Incorrectly'],
        answer: 3,
        explanation: '"Incorrectly" is an adverb because it describes how Adam answered the question (modifying the verb "answered").'
      }
    ]
  },
  {
    id: 'battleship-questions',
    name: 'Battleship Questions',
    author: 'Grammar Battleships',
    global: true,
    updatedAt: NOW,
    questions: [
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Identify the pronoun in this sentence: "Aina is a lecturer. She teaches English."',
        options: ['Lecturer', 'English', 'She'],
        answer: 2,
        explanation: 'A pronoun replaces a noun or refers to someone or something. "She" replaces the name Aina.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Identify the conjunction in this sentence: "Although she felt nervous, she participated."',
        options: ['Nervous', 'Although', 'Participated'],
        answer: 1,
        explanation: '"Although" is a subordinating conjunction. It introduces a dependent clause and connects it to the main clause.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which sentence contains a linking verb?',
        options: ['The students discuss the issue.', 'The baby sleeps peacefully.', 'The soup tastes good.'],
        answer: 2,
        explanation: '"Tastes" is a linking verb because it connects the subject "The soup" to the adjective "good", which describes the soup.'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Arrange the words to form a grammatically correct sentence:',
        tiles: ['The', 'students', 'study', 'in', 'the', 'library.'],
        answer: ['The', 'students', 'study', 'in', 'the', 'library.'],
        explanation: 'The = determiner; Students = noun; Study = verb; In = preposition; Library = noun. The preposition "in" shows the place where the students study.'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Arrange the words to form a grammatically correct sentence:',
        tiles: ['She', 'wears', 'a', 'beautiful', 'dress.'],
        answer: ['She', 'wears', 'a', 'beautiful', 'dress.'],
        explanation: 'She = pronoun; Wears = verb; A = determiner; Beautiful = adjective; Dress = noun. The adjective "beautiful" describes the noun "dress".'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Arrange the words to form a grammatically correct sentence:',
        tiles: ['The', 'students', 'completed', 'their', 'assignment', 'carefully.'],
        answer: ['The', 'students', 'completed', 'their', 'assignment', 'carefully.'],
        explanation: 'Students = noun; Completed = verb; Their = possessive determiner; Assignment = noun; Carefully = adverb modifying "completed".'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Arrange the words to form a grammatically correct sentence:',
        tiles: ['We', 'stayed', 'inside', 'because', 'it', 'was', 'raining.'],
        answer: ['We', 'stayed', 'inside', 'because', 'it', 'was', 'raining.'],
        explanation: 'We = pronoun; Stayed = verb; Inside = adverb; Because = subordinating conjunction connecting the reason to the main clause.'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Arrange the words to form a grammatically correct sentence:',
        tiles: ['Wow!', 'The', 'students', 'performed', 'well.'],
        answer: ['Wow!', 'The', 'students', 'performed', 'well.'],
        explanation: 'Wow = interjection; Students = noun; Performed = verb; Well = adverb. "Wow" expresses surprise or admiration, while "well" describes how they performed.'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Click the grammatical error in this sentence:',
        words: ['She', 'work', 'every', 'day.'],
        answer: 1,
        explanation: 'Correct sentence: "She works every day." The subject "She" is singular, so the verb must be "works" to follow subject-verb agreement.'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Click the grammatical error in this sentence:',
        words: ['The', 'students', 'was', 'ready', 'for', 'the', 'examination.'],
        answer: 2,
        explanation: 'Correct sentence: "The students were ready for the examination." "Students" is a plural subject, so we must use "were" instead of "was".'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Click the grammatical error in this sentence:',
        words: ['She', 'can', 'speaks', 'English', 'fluently.'],
        answer: 2,
        explanation: 'Correct sentence: "She can speak English fluently." After a modal auxiliary verb such as "can", we must use the base form of the main verb ("speak").'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Click the grammatical error in this sentence:',
        words: ['Although', 'she', 'was', 'tired,', 'but', 'she', 'continued', 'studying.'],
        answer: 4,
        explanation: 'Correct sentence: "Although she was tired, she continued studying." Do not use "although" and "but" together — "although" already connects the clauses.'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Click the grammatical error in this sentence:',
        words: ['He', 'drives', 'very', 'careful.'],
        answer: 3,
        explanation: 'Correct sentence: "He drives very carefully." "Carefully" is an adverb that modifies the verb "drives" to describe how an action is performed.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Complete the sentence with the correct pronoun: "Aina and I are classmates. ______ study English together."',
        answers: ['We'],
        explanation: '"We" is a personal pronoun used to refer to the speaker and another person.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Fill in the blank with the correct preposition: "The students are studying ______ the library."',
        answers: ['in'],
        explanation: '"In" is a preposition of place. It indicates that the students are inside the library.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Complete the sentence with the correct adverb: "The lecturer explained the lesson ______." (Hint: Use the adverb form of "clear".)',
        answers: ['clearly'],
        explanation: '"Clearly" is an adverb formed by adding -ly to the adjective "clear". It modifies the verb "explained".'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Fill in the blank with the correct conjunction: "We stayed inside ______ it was raining."',
        answers: ['because'],
        explanation: '"Because" is a subordinating conjunction that introduces a reason. It explains why we stayed inside.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Complete the sentence with a suitable interjection: "______! I finally passed my examination!"',
        answers: ['Yay', 'Yay!', 'Hooray', 'Hooray!', 'Hurray', 'Yes'],
        explanation: '"Yay!" is an interjection that expresses joy or happiness.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Fill in the blank with the correct preposition: "The students walked ______ the tunnel."',
        answers: ['through'],
        explanation: '"Through" is a preposition of movement. It describes movement within and out of a space.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Complete the sentence with the correct possessive pronoun: "This book belongs to me. It is ______."',
        answers: ['mine'],
        explanation: '"Mine" is a possessive pronoun that shows ownership. It stands alone without a noun after it.'
      }
    ]
  },
  {
    id: 'advanced-english-grammar',
    name: 'Advanced English Grammar',
    author: 'Grammar Battleships',
    global: true,
    updatedAt: NOW,
    questions: [
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Not until the final audit was completed ________ the extent of the financial discrepancy.',
        options: ['the board realized', 'did the board realize', 'had the board been realizing'],
        answer: 1,
        explanation: 'Negative/restrictive adverbials ("Not until...") placed at the beginning of a sentence require subject-auxiliary inversion in the main clause.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'The committee recommended that the newly proposed policy ________ before the end of the fiscal year.',
        options: ['be implemented', 'is implemented', 'was implemented'],
        answer: 0,
        explanation: 'Verbs of recommendation ("recommend", "suggest", "insist") trigger the mandative subjunctive, which uses the bare infinitive ("be").'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: '________ the warning signs earlier, the expedition would not be stranded in the valley right now.',
        options: ['Had they heeded', 'If they heeded', 'Should they have heeded'],
        answer: 0,
        explanation: 'This is an inverted mixed conditional (past unreal condition + present unreal result: "If they had heeded... would not be").'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'She regretted ________ the confidential memo to the entire department, as it caused unnecessary panic.',
        options: ['to forward', 'forwarding', 'to have been forwarding'],
        answer: 1,
        explanation: '"Regret" + gerund (-ing) refers to feeling sorry about a past action; "regret" + infinitive is used to announce bad news.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Neither the chief architect nor the senior engineers ________ willing to sign off on the flawed blueprint.',
        options: ['was', 'is', 'were'],
        answer: 2,
        explanation: 'With "neither... nor", the verb agrees with the closer subject ("senior engineers", which is plural).'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Rearrange the words to form a grammatically correct sentence:',
        tiles: ['Rarely', 'have', 'I', 'witnessed', 'such', 'remarkable', 'resilience', 'in', 'a', 'crisis.'],
        answer: ['Rarely', 'have', 'I', 'witnessed', 'such', 'remarkable', 'resilience', 'in', 'a', 'crisis.'],
        explanation: 'Negative adverbial inversion: "Rarely have I witnessed such remarkable resilience in a crisis."'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Rearrange the words to form a grammatically correct sentence:',
        tiles: ['It', 'was', 'the', 'anonymous', 'whistleblower', 'who', 'exposed', 'the', 'corruption.'],
        answer: ['It', 'was', 'the', 'anonymous', 'whistleblower', 'who', 'exposed', 'the', 'corruption.'],
        explanation: 'Cleft sentence for emphasis: "It was the anonymous whistleblower who exposed the corruption."'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Rearrange the words to form a grammatically correct sentence:',
        tiles: ['Scarcely', 'had', 'the', 'train', 'departed', 'when', 'he', 'realized', 'his', 'passport', 'was', 'missing.'],
        answer: ['Scarcely', 'had', 'the', 'train', 'departed', 'when', 'he', 'realized', 'his', 'passport', 'was', 'missing.'],
        explanation: 'Inverted correlative structure ("scarcely... when"): "Scarcely had the train departed when he realized his passport was missing."'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Rearrange the words to form a grammatically correct sentence:',
        tiles: ['The', 'more', 'complex', 'the', 'algorithm', 'becomes,', 'the', 'harder', 'it', 'is', 'to', 'debug.'],
        answer: ['The', 'more', 'complex', 'the', 'algorithm', 'becomes,', 'the', 'harder', 'it', 'is', 'to', 'debug.'],
        explanation: 'Double comparative structure: "The more complex the algorithm becomes, the harder it is to debug."'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Rearrange the words to form a grammatically correct sentence:',
        tiles: ['Were', 'the', 'director', 'to', 'resign', 'tomorrow,', 'the', 'entire', 'project', 'would', 'stall.'],
        answer: ['Were', 'the', 'director', 'to', 'resign', 'tomorrow,', 'the', 'entire', 'project', 'would', 'stall.'],
        explanation: 'Inverted second conditional: "Were the director to resign tomorrow, the entire project would stall."'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Click the part of the sentence that contains the grammatical error:',
        words: ['Walking through the ancient ruins at dusk,', 'the crumbling stone arches', 'seemed', 'to whisper', 'secrets', 'of a forgotten empire', 'to the tourists.'],
        answer: 1,
        explanation: 'Dangling modifier: it implies the arches were walking. Correction: "Walking through the ancient ruins at dusk, the tourists heard the crumbling stone arches seem to whisper..."'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Click the grammatical error in this sentence:',
        words: ['The', 'number', 'of', 'applicants', 'who', 'have', 'submitted', 'their', 'portfolios', 'before', 'the', 'deadline', 'are', 'significantly', 'higher', 'than', 'last', 'year.'],
        answer: 12,
        explanation: 'Correction: "is". "The number of" takes a singular verb (unlike "a number of", which takes a plural verb).'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Click the grammatical error in this sentence:',
        words: ['Between', 'you', 'and', 'I,', 'the', 'revised', 'marketing', 'strategy', 'lacks', 'the', 'coherence', 'needed', 'to', 'attract', 'international', 'investors.'],
        answer: 3,
        explanation: 'Correction: "Between you and me". "Between" is a preposition and requires the object pronoun ("me").'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Click the grammatical error in this sentence:',
        words: ['Having', 'laid', 'awake', 'for', 'hours', 'worrying', 'about', 'the', 'presentation,', 'he', 'finally', 'drifted', 'off', 'just', 'before', 'dawn.'],
        answer: 1,
        explanation: 'Correction: "Having lain". "Lie" (to recline) is intransitive, and its past participle is "lain" ("lay" is transitive and requires a direct object).'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Click the grammatical error in this sentence:',
        words: ['The', 'research', 'team', 'collected', 'less', 'samples', 'this', 'quarter', 'due', 'to', 'the', 'unexpected', 'shortage', 'of', 'laboratory', 'equipment.'],
        answer: 4,
        explanation: 'Correction: "fewer samples". "Fewer" is used with countable plural nouns ("samples"); "less" is used with uncountable nouns.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Fill in the blank with the correct form: "By the time the rescue vessel arrives at dawn, the stranded crew ________ (drift) at sea for over forty-eight hours."',
        answers: ['will have been drifting'],
        explanation: 'Future perfect continuous ("will have been drifting") is used for an action continuing up to a specific future point.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Fill in the blank with the correct form: "________ (exhaust) by the relentless negotiations, the diplomats still refused to abandon the peace talks."',
        answers: ['Exhausted'],
        explanation: 'Past participle clause ("Exhausted") expressing a passive/concessive state.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Fill in the blank with a single appropriate word: "No sooner had the curtain risen ________ the lead actor forgot his opening monologue."',
        answers: ['than'],
        explanation: 'Correlative conjunction: "No sooner... than".'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Fill in the blank with the correct form: "The ancient manuscript is believed ________ (write) by a monastic scholar in the twelfth century."',
        answers: ['to have been written'],
        explanation: 'Perfect passive infinitive ("to have been written") for a past action reported in the present.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Fill in the blank with the correct form: "I would rather you ________ (not / disclose) the preliminary findings until the peer review is complete."',
        answers: ['did not disclose', "didn't disclose"],
        explanation: '"Would rather" + subject uses the past subjunctive/simple past ("did not disclose" or "didn\'t disclose") to express a present or future preference.'
      }
    ]
  },
  {
    id: 'grammify',
    name: 'Grammify',
    author: 'Grammar Battleships',
    global: true,
    updatedAt: NOW,
    questions: [
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which sentence is grammatically correct?',
        options: ["She don't like coffee.", "She doesn't likes coffee.", "She doesn't like coffee.", 'She not like coffee.'],
        answer: 2,
        explanation: 'With the third-person singular subject "she", use the auxiliary "doesn\'t" followed by the base form of the verb ("like", not "likes").'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Identify the dependent clause: "Although it was raining, we continued playing football."',
        options: ['We continued playing football.', 'Although it was raining.', 'It was raining.', 'Playing football.'],
        answer: 1,
        explanation: 'A dependent clause contains a subject and verb but cannot stand alone as a complete thought. The subordinating conjunction "although" makes it dependent.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which sentence is a compound-complex sentence?',
        options: [
          'I went home because I was tired.',
          'I was tired, but I finished my homework.',
          'Although I was tired, I finished my homework, and I went to bed.',
          'I went home.'
        ],
        answer: 2,
        explanation: 'A compound-complex sentence has at least two independent clauses ("I finished my homework"; "I went to bed") and at least one dependent clause ("Although I was tired").'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Choose the correct passive voice sentence for: "The chef prepared the delicious meal."',
        options: [
          'The delicious meal prepared the chef.',
          'The delicious meal was prepared by the chef.',
          'The chef was prepared by the meal.',
          'The delicious meal is prepare by the chef.'
        ],
        answer: 1,
        explanation: 'To form the simple past passive, make the object ("the delicious meal") the subject and use was/were + past participle ("was prepared").'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which word is a subordinating conjunction?',
        options: ['And', 'But', 'Although', 'Or'],
        answer: 2,
        explanation: '"Although" introduces a dependent clause, making it a subordinating conjunction. "And", "but", and "or" are coordinating conjunctions.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which sentence uses correct subject-verb agreement?',
        options: [
          'The students is studying.',
          'The teacher and student are talking.',
          'My friends was late.',
          'She have two books.'
        ],
        answer: 1,
        explanation: 'A compound subject joined by "and" is plural and takes the plural verb "are". The other options mismatch singular/plural subjects and verbs.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Identify the adverb: "He quickly completed his assignment."',
        options: ['He', 'Quickly', 'Completed', 'Assignment'],
        answer: 1,
        explanation: '"Quickly" is an adverb of manner because it modifies the verb "completed", explaining how he completed the assignment.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which sentence contains a relative clause?',
        options: [
          'I enjoy reading books.',
          'The boy who won the competition is my friend.',
          'She runs every morning.',
          'They are playing outside.'
        ],
        answer: 1,
        explanation: '"Who won the competition" is a relative clause introduced by the relative pronoun "who", giving more information about "the boy".'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Choose the correct conditional sentence.',
        options: [
          'If I study hard, I will pass the examination.',
          'If I studied hard, I will passed the examination.',
          'If I studies hard, I pass yesterday.',
          'If I studying hard, I will pass.'
        ],
        answer: 0,
        explanation: 'This is a correct First Conditional sentence for a real future possibility: If + present simple ("study"), will + base verb ("will pass").'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which sentence contains a misplaced modifier?',
        options: [
          'She carefully opened the door.',
          'Running quickly, the bus was missed by Ali.',
          'Ali opened the door carefully.',
          'The girl smiled happily.'
        ],
        answer: 1,
        explanation: 'The participial phrase "Running quickly" is placed next to "the bus", illogically suggesting the bus was running instead of Ali.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Choose a suitable conjunction to complete the sentence: "I wanted to play football, __________ it was raining."',
        answers: ['but', 'yet'],
        explanation: 'The coordinating conjunction "but" (or "yet") is used to show contrast between wanting to play football and the rain.'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Find the grammatical mistake in this sentence:',
        words: ['She', 'go', 'to', 'school', 'every', 'day.'],
        answer: 1,
        explanation: 'Correct sentence: "She goes to school every day." In the simple present tense, a third-person singular subject ("She") requires -es added to "go" to form "goes".'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Identify the verb in this sentence: "The children played happily at the park."',
        answers: ['played'],
        explanation: '"Played" is the action verb showing what the subject ("the children") did.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Combine these two sentences using the word "because": "I was hungry. I ate a sandwich."',
        answers: [
          'I ate a sandwich because I was hungry.',
          'I ate a sandwich because I was hungry',
          'Because I was hungry, I ate a sandwich.',
          'Because I was hungry, I ate a sandwich'
        ],
        explanation: '"Because" introduces the reason ("I was hungry") for the action ("I ate a sandwich"). "Because I was hungry, I ate a sandwich." is also correct.'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Build a grammatically correct sentence using the word "Although":',
        tiles: ['Although', 'it', 'was', 'raining,', 'we', 'still', 'went', 'to', 'the', 'park.'],
        answer: ['Although', 'it', 'was', 'raining,', 'we', 'still', 'went', 'to', 'the', 'park.'],
        explanation: '"Although" introduces a contrasting dependent clause followed by a complete main clause.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Complete the sentence using the correct verb: "She __________ (eat) breakfast every morning."',
        answers: ['eats'],
        explanation: 'For habitual actions ("every morning") with a third-person singular subject ("She"), add -s to the base verb to form "eats".'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Change this sentence into the past tense: "I play badminton with my friends."',
        answers: ['I played badminton with my friends.', 'I played badminton with my friends', 'played'],
        explanation: '"Play" is a regular verb; add -ed to change it from the present tense to the simple past tense ("played").'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Identify the adjective in this sentence: "The beautiful girl bought a new dress."',
        answers: ['beautiful, new', 'beautiful and new', 'beautiful', 'new', 'new, beautiful', 'new and beautiful'],
        explanation: 'Both words are adjectives: "beautiful" describes the noun "girl", and "new" describes the noun "dress". (Either or both are accepted.)'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Find the grammatical mistake in this sentence:',
        words: ['They', 'was', 'playing', 'football', 'yesterday.'],
        answer: 1,
        explanation: 'Correct sentence: "They were playing football yesterday." The plural subject "They" requires the plural past-tense auxiliary verb "were", not the singular "was".'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Build a grammatically correct sentence using the word "Because":',
        tiles: ['Because', 'she', 'studied', 'hard,', 'she', 'passed', 'the', 'test.'],
        answer: ['Because', 'she', 'studied', 'hard,', 'she', 'passed', 'the', 'test.'],
        explanation: '"Because" clearly connects a reason (cause) with a result (effect).'
      }
    ]
  },
  {
    id: 'grammar-challenge',
    name: 'Grammar Challenge',
    author: 'Grammar Battleships',
    global: true,
    updatedAt: NOW,
    questions: [
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which sentence is grammatically correct?',
        options: [
          "He don't understand the lesson.",
          "He doesn't understands the lesson.",
          "He doesn't understand the lesson.",
          'He not understand the lesson.'
        ],
        answer: 2,
        explanation: 'With the third-person singular subject "He", use "doesn\'t" followed by the base verb "understand".'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Identify the dependent clause: "When the bell rang, the students left the classroom."',
        options: ['The students left the classroom.', 'When the bell rang.', 'The students.', 'Left the classroom.'],
        answer: 1,
        explanation: '"When the bell rang" is the dependent clause — it begins with the subordinating conjunction "when" and cannot stand alone.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which sentence is a compound-complex sentence?',
        options: [
          'Mira stayed home because she was sick.',
          'Mira was sick, but she attended class.',
          'Although Mira was sick, she attended class, and she completed her work.',
          'Mira attended class.'
        ],
        answer: 2,
        explanation: 'It contains a dependent clause ("Although Mira was sick") and two independent clauses ("she attended class" and "she completed her work").'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Choose the correct passive voice sentence for: "The students cleaned the hall."',
        options: [
          'The hall cleaned the students.',
          'The hall was cleaned by the students.',
          'The students were cleaned by the hall.',
          'The hall is clean by the students.'
        ],
        answer: 1,
        explanation: 'In the passive voice, the object ("the hall") becomes the subject: "The hall was cleaned by the students."'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which word is a subordinating conjunction?',
        options: ['Yet', 'Nor', 'Unless', 'And'],
        answer: 2,
        explanation: '"Unless" is a subordinating conjunction, whereas "yet", "nor", and "and" are coordinating conjunctions.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which sentence has correct subject-verb agreement?',
        options: [
          'The list of names are on the table.',
          'My brother and sister is at home.',
          'Each student has a textbook.',
          'The players was excited.'
        ],
        answer: 2,
        explanation: '"Each student" is singular and takes the singular verb "has".'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Identify the adverb in: "The baby slept peacefully in the cot."',
        options: ['Baby', 'Slept', 'Peacefully', 'Cot'],
        answer: 2,
        explanation: '"Peacefully" is an adverb describing how the baby slept.'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which sentence contains a relative clause?',
        options: [
          'We watched a movie last night.',
          'The woman who lives next door is a doctor.',
          'The children laughed loudly.',
          'My father drives carefully.'
        ],
        answer: 1,
        explanation: '"Who lives next door" is a relative clause modifying "the woman".'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Choose the correct first conditional sentence.',
        options: [
          'If it rains, we will stay indoors.',
          'If it will rain, we stayed indoors.',
          'If it rained, we will stays indoors.',
          'If it raining, we stay indoors yesterday.'
        ],
        answer: 0,
        explanation: 'First conditional uses "If" + present simple ("rains"), followed by "will" + base verb ("will stay").'
      },
      {
        format: 'objective',
        kind: 'choice',
        prompt: 'Which sentence contains a misplaced modifier?',
        options: [
          'After studying, Hana revised her notes.',
          'Covered in chocolate, Amir ate the cake.',
          'Hana revised her notes carefully.',
          'The cat slept under the chair.'
        ],
        answer: 1,
        explanation: 'The wording suggests Amir is covered in chocolate; the modifier should describe the cake.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Fill in the blank with a suitable conjunction: "I wanted to go cycling, ______ the weather was bad."',
        answers: ['but', 'yet'],
        explanation: '"But" or "yet" shows contrast between wanting to go cycling and the bad weather.'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Click the grammatical mistake in this sentence:',
        words: ['My', 'mother', 'cook', 'dinner', 'every', 'evening.'],
        answer: 2,
        explanation: 'Correct sentence: "My mother cooks dinner every evening." The singular subject "My mother" takes the verb "cooks".'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Identify the verb in this sentence: "The birds are building a nest."',
        answers: ['are building', 'building'],
        explanation: '"Are building" is the verb phrase showing what the subject ("The birds") is doing.'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Combine the sentences using "because": "Daniel took an umbrella. It was raining."',
        answers: [
          'Daniel took an umbrella because it was raining.',
          'Daniel took an umbrella because it was raining',
          'Because it was raining, Daniel took an umbrella.',
          'Because it was raining, Daniel took an umbrella'
        ],
        explanation: '"Because" connects the action ("Daniel took an umbrella") to the reason ("it was raining").'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Build a grammatically correct sentence using the word "Although":',
        tiles: ['Although', 'it', 'was', 'late,', 'we', 'continued', 'studying.'],
        answer: ['Although', 'it', 'was', 'late,', 'we', 'continued', 'studying.'],
        explanation: '"Although" introduces a contrasting dependent clause ("Although it was late") followed by a main clause ("we continued studying.").'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Fill in the blank using the correct form of the verb: "My sister ______ (watch) television every night."',
        answers: ['watches'],
        explanation: 'With the third-person singular subject "My sister", add -es to "watch" to form "watches".'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Change this sentence into the past tense: "They visit their grandparents every Sunday."',
        answers: ['They visited their grandparents every Sunday.', 'They visited their grandparents every Sunday', 'visited'],
        explanation: '"Visit" is a regular verb; add -ed to change it into the simple past tense ("visited").'
      },
      {
        format: 'fill-blank',
        kind: 'blank',
        prompt: 'Identify the adjectives in this sentence: "The small puppy has soft fur."',
        answers: ['small and soft', 'small, soft', 'small soft', 'soft and small', 'small', 'soft'],
        explanation: '"Small" describes the noun "puppy", and "soft" describes the noun "fur".'
      },
      {
        format: 'spot-error',
        kind: 'spot',
        prompt: 'Click the grammatical mistake in this sentence:',
        words: ['The', 'children', 'was', 'excited', 'about', 'the', 'trip.'],
        answer: 2,
        explanation: 'Correct sentence: "The children were excited about the trip." "Children" is plural, so use "were" instead of "was".'
      },
      {
        format: 'builder',
        kind: 'builder',
        prompt: 'Build a grammatically correct sentence using the word "Because":',
        tiles: ['I', 'brought', 'a', 'jacket', 'because', 'the', 'weather', 'was', 'cold.'],
        answer: ['I', 'brought', 'a', 'jacket', 'because', 'the', 'weather', 'was', 'cold.'],
        explanation: '"Because" connects the result ("I brought a jacket") with the reason ("the weather was cold").'
      }
    ]
  }
];
