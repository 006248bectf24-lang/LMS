import { Assignment } from '../models/Assignment';
import { Course } from '../models/Course';
import { Lesson } from '../models/Lesson';
import { Module } from '../models/Module';
import { QuestionType, Quiz } from '../models/Quiz';

type SeedQuestion = {
  text: string;
  type: QuestionType;
  points: number;
  options: { text: string; isCorrect: boolean }[];
};

const singleChoice = (
  text: string,
  correct: string,
  incorrect: [string, string]
): SeedQuestion => ({
  text,
  type: 'single-choice',
  points: 1,
  options: [
    { text: correct, isCorrect: true },
    { text: incorrect[0], isCorrect: false },
    { text: incorrect[1], isCorrect: false },
  ],
});

const courseResources = [
  {
    courseTitle: 'Full-Stack TypeScript & MERN Engineering',
    videoTitle: 'MongoDB Crash Course',
    videoUrl: 'https://www.youtube.com/watch?v=ofme2o29ngU',
    videoDescription: 'Review how MongoDB stores application data in flexible documents.',
    quizTitle: 'Full-Stack Architecture & Security Quiz',
    quizDescription: 'Check your understanding of full-stack architecture and secure APIs.',
    questions: [
      singleChoice(
        'Where should request data be validated?',
        'At the server boundary before business logic runs',
        ['Only in the browser', 'Only after saving to the database']
      ),
      singleChoice(
        'Which database is part of the MERN stack?',
        'MongoDB',
        ['SQLite', 'Redis']
      ),
      singleChoice(
        'Why should passwords be hashed?',
        'To avoid storing recoverable plain-text passwords',
        ['To make passwords visible in logs', 'To reuse a password as a session token']
      ),
    ],
    assignmentTitle: 'REST API Design & ER Diagram Submission',
    assignmentDescription: `Task: Design the backend for a small online course platform.
1. Draw an ER diagram for users, courses, lessons, and enrollments.
2. List at least five REST endpoints with method, path, and purpose.
3. Explain how you validate requests and protect instructor-only actions.
4. Describe how passwords should be stored safely.
Submit: One PDF or ZIP containing your diagram and written answers.`,
  },
  {
    courseTitle: 'Cloud & Container Deployment with Docker',
    videoTitle: 'Docker Tutorial for Beginners',
    videoUrl: 'https://www.youtube.com/watch?v=fqMOX6JJhGo',
    videoDescription: 'Follow a practical introduction to containers, images, and Docker workflows.',
    quizTitle: 'Docker & Deployment Quiz',
    quizDescription: 'Test your knowledge of images, containers, and Compose.',
    questions: [
      singleChoice(
        'What is a Docker image?',
        'A packaged template used to create containers',
        ['A running virtual machine only', 'A source-control branch']
      ),
      singleChoice(
        'What does Docker Compose help manage?',
        'Multi-container application services',
        ['Database table relationships', 'Browser routes']
      ),
      singleChoice(
        'Why use a multi-stage production build?',
        'To keep build tools out of the final runtime image',
        ['To expose secrets in the image', 'To disable dependency installation']
      ),
    ],
    assignmentTitle: 'Containerize a Web Application',
    assignmentDescription: `Task: Prepare a small web application to run with Docker.
1. Write a Dockerfile for the app, using separate build and runtime stages where appropriate.
2. Create a Compose file for the app and its required services.
3. Document the ports and environment variables; do not include real secrets.
4. Include the exact command to build and start the application.
Submit: A PDF or ZIP with the Dockerfile, Compose file, and a short setup guide.`,
  },
  {
    courseTitle: 'Modern React & Frontend Architecture',
    videoTitle: 'React JS Crash Course',
    videoUrl: 'https://www.youtube.com/watch?v=w7ejDZ8SWv8',
    videoDescription: 'Build a React interface and review component-based frontend patterns.',
    quizTitle: 'React Foundations Quiz',
    quizDescription: 'Review components, state, and rendering lists in React.',
    questions: [
      singleChoice(
        'What is a React component?',
        'A reusable unit of UI and behavior',
        ['A database table', 'A CSS file required for every page']
      ),
      singleChoice(
        'Which hook is commonly used for local component state?',
        'useState',
        ['useRoute', 'useMarkup']
      ),
      singleChoice(
        'Why should rendered list items have stable keys?',
        'So React can track items correctly between renders',
        ['To encrypt the list data', 'To replace accessibility labels']
      ),
    ],
    assignmentTitle: 'Build a Reusable React Interface',
    assignmentDescription: `Task: Build a responsive course dashboard in React.
1. Create at least three reusable components (for example: course card, filter, progress panel).
2. Add one working interaction, such as filtering courses or saving a course.
3. Make the layout work on mobile and desktop.
4. Use readable labels, keyboard-friendly controls, and sensible empty states.
Submit: A ZIP of the source code plus screenshots and a short accessibility note.`,
  },
  {
    courseTitle: 'Python for Data Analysis',
    videoTitle: 'Learn Python - Full Course for Beginners',
    videoUrl: 'https://www.youtube.com/watch?v=rfscVS0vtbw',
    videoDescription: 'Learn Python fundamentals used to clean and analyze data.',
    quizTitle: 'Python Data Analysis Quiz',
    quizDescription: 'Check your understanding of data cleaning and analysis basics.',
    questions: [
      singleChoice(
        'What is a pandas DataFrame?',
        'A two-dimensional labeled data structure',
        ['A Python package installer', 'A function that only draws charts']
      ),
      singleChoice(
        'What should you do with missing values before analysis?',
        'Inspect them and apply a justified handling strategy',
        ['Always replace them with zero without checking', 'Ignore them in every calculation']
      ),
      singleChoice(
        'Why visualize a dataset?',
        'To communicate patterns and potential anomalies',
        ['To guarantee every result is causal', 'To remove the need for data validation']
      ),
    ],
    assignmentTitle: 'Analyze a Small Dataset',
    assignmentDescription: `Task: Analyze a small public or made-up dataset using Python.
1. Describe the dataset and clean at least one data-quality issue.
2. Calculate three useful summary statistics.
3. Create two charts that help explain the data.
4. Write three findings and one limitation of your analysis.
Submit: A PDF or ZIP with your notebook or script, charts, and written findings. Do not include private data.`,
  },
  {
    courseTitle: 'UI/UX Design from Research to Prototype',
    videoTitle: 'UI / UX Design Tutorial in Figma',
    videoUrl: 'https://www.youtube.com/watch?v=c9Wg6Cb_YlU',
    videoDescription: 'Explore a user-centered workflow from wireframe to a Figma prototype.',
    quizTitle: 'User Experience Design Quiz',
    quizDescription: 'Review research, prototyping, usability, and accessibility principles.',
    questions: [
      singleChoice(
        'What is the main purpose of a low-fidelity wireframe?',
        'Explore structure and flow before visual polish',
        ['Finalize production colors', 'Replace user research']
      ),
      singleChoice(
        'What does usability testing help reveal?',
        'Where real users struggle with a task',
        ['The exact future sales volume', 'Whether a product needs no iteration']
      ),
      singleChoice(
        'Which practice improves text accessibility?',
        'Use sufficient contrast and readable type sizes',
        ['Use color as the only way to convey meaning', 'Make all text very small']
      ),
    ],
    assignmentTitle: 'Prototype a User Journey',
    assignmentDescription: `Task: Design a better way for a learner to find and start a course.
1. Write one short user persona and the learner's main goal.
2. Map the steps from opening the catalog to starting a course.
3. Sketch three screens and create a clickable or clearly annotated prototype.
4. Explain one usability choice and one accessibility improvement.
Submit: A PDF or ZIP with the persona, flow, screens, and prototype link or export.`,
  },
  {
    courseTitle: 'Cybersecurity Fundamentals',
    videoTitle: 'Cyber Security in 7 Minutes',
    videoUrl: 'https://www.youtube.com/watch?v=inWWhr5tnEA',
    videoDescription: 'Review common security concepts and practical ways to reduce risk.',
    quizTitle: 'Cybersecurity Basics Quiz',
    quizDescription: 'Test your knowledge of security principles and everyday defenses.',
    questions: [
      singleChoice(
        'What does confidentiality protect?',
        'Information from unauthorized access',
        ['Systems from every possible outage', 'Data from being backed up']
      ),
      singleChoice(
        'What does multi-factor authentication add?',
        'An additional proof of identity beyond one password',
        ['A shared public password', 'A replacement for access control']
      ),
      singleChoice(
        'What is a safe response to a suspicious attachment?',
        'Verify the sender and report it before opening',
        ['Enable macros immediately', 'Forward it to all coworkers']
      ),
    ],
    assignmentTitle: 'Create a Basic Threat Model',
    assignmentDescription: `Task: Create a basic threat model for a learning platform.
1. List important assets and who should be allowed to access them.
2. Draw or describe the main trust boundaries.
3. Identify three realistic threats to accounts, courses, or uploaded files.
4. Give one practical mitigation for each threat.
Submit: A PDF or ZIP with your diagram and explanations. Never include real credentials or sensitive data.`,
  },
  {
    courseTitle: 'Mobile App Development with React Native',
    videoTitle: 'React Native Tutorial for Beginners',
    videoUrl: 'https://www.youtube.com/watch?v=0-S5a0eXPoc',
    videoDescription: 'Build a cross-platform mobile interface with React Native components.',
    quizTitle: 'React Native Development Quiz',
    quizDescription: 'Review cross-platform UI, components, navigation, and device APIs.',
    questions: [
      singleChoice(
        'What is a benefit of React Native?',
        'Sharing much of the UI code across mobile platforms',
        ['Using browser-only DOM elements on every screen', 'Avoiding all platform testing']
      ),
      singleChoice(
        'Which component is designed for native text rendering?',
        'Text',
        ['div', 'table']
      ),
      singleChoice(
        'Why test a mobile app on target devices?',
        'To catch platform-specific behavior and usability issues',
        ['To avoid checking app permissions', 'To guarantee identical hardware']
      ),
    ],
    assignmentTitle: 'Prototype a Cross-Platform Mobile Screen',
    assignmentDescription: `Task: Prototype a mobile screen for tracking course progress.
1. Build a screen that lists a learner's enrolled courses and progress.
2. Add navigation to a course detail screen or a simple interactive state change.
3. Use React Native components rather than browser-only elements.
4. Note one Android and one iOS behavior you would test on a device.
Submit: A PDF or ZIP with source code and screenshots or a short setup guide.`,
  },
  {
    courseTitle: 'Project Management for Digital Teams',
    videoTitle: 'Project Management Full Course',
    videoUrl: 'https://www.youtube.com/watch?v=uWPIsaYpY7U',
    videoDescription: 'Review project planning, delivery, risks, and team coordination.',
    quizTitle: 'Digital Project Management Quiz',
    quizDescription: 'Check your understanding of planning, backlogs, and delivery risks.',
    questions: [
      singleChoice(
        'What is a product backlog?',
        'An ordered list of work that may be needed for a product',
        ['A record of completed payroll only', 'A fixed list that cannot change']
      ),
      singleChoice(
        'What is the purpose of identifying project risks early?',
        'Plan responses before risks become issues',
        ['Guarantee no project change', 'Avoid communicating with stakeholders']
      ),
      singleChoice(
        'What should a useful sprint goal provide?',
        'A shared outcome that guides the team during the sprint',
        ['A list of unrelated individual tasks', 'A promise that scope can never change']
      ),
    ],
    assignmentTitle: 'Plan a Two-Week Digital Project',
    assignmentDescription: `Task: Plan a two-week project to add a course search feature to an LMS.
1. Write the project goal and how you will know it is successful.
2. Create and prioritize at least five backlog items.
3. Divide the work into a two-week delivery plan.
4. List three project risks and a response for each.
5. Write a short progress update for a stakeholder.
Submit: One PDF or ZIP containing the goal, backlog, plan, risks, and update.`,
  },
  {
    courseTitle: 'SQL & Relational Database Design',
    videoTitle: 'SQL Tutorial - Full Database Course',
    videoUrl: 'https://www.youtube.com/watch?v=HXV3zeQKqGY',
    videoDescription: 'Practice SQL queries and review relational database fundamentals.',
    quizTitle: 'SQL & Database Design Quiz',
    quizDescription: 'Review joins, keys, normalization, and query fundamentals.',
    questions: [
      singleChoice(
        'What does an INNER JOIN return?',
        'Rows with matching values in both joined tables',
        ['Every possible row combination', 'Only rows with no matching values']
      ),
      singleChoice(
        'What is the purpose of a primary key?',
        'Uniquely identify each row in a table',
        ['Store multiple copies of every row', 'Replace all foreign keys']
      ),
      singleChoice(
        'Why create a database index?',
        'To speed up selected lookups, with storage and write tradeoffs',
        ['To guarantee every query is faster', 'To encrypt the entire database']
      ),
    ],
    assignmentTitle: 'Model and Query a Relational Database',
    assignmentDescription: `Task: Design a database for a small course catalog.
1. Create a schema with at least three related tables.
2. Mark primary keys and foreign keys; explain one normalization decision.
3. Write five useful SQL queries, including a JOIN and an aggregate.
4. Add a short note explaining what each query returns.
Submit: A PDF or ZIP with the schema and runnable SQL. Use sample data only.`,
  },
  {
    courseTitle: 'AI Foundations & Responsible Prompting',
    videoTitle: 'But what is a neural network?',
    videoUrl: 'https://www.youtube.com/watch?v=aircAruvnKk',
    videoDescription: 'Build intuition for neural networks and how modern AI systems learn.',
    quizTitle: 'AI Foundations & Responsible Use Quiz',
    quizDescription: 'Review prompts, evaluation, limitations, and responsible AI use.',
    questions: [
      singleChoice(
        'What does adding context to a prompt usually help with?',
        'Clarifying the task and constraints for the model',
        ['Guaranteeing every answer is factual', 'Removing the need to review output']
      ),
      singleChoice(
        'How should important generated claims be handled?',
        'Verify them against reliable sources',
        ['Assume they are true because they sound confident', 'Publish them without review']
      ),
      singleChoice(
        'What should you avoid entering into public AI tools?',
        'Sensitive personal or confidential information',
        ['A generic writing goal', 'A non-sensitive formatting preference']
      ),
    ],
    assignmentTitle: 'Evaluate an AI-Assisted Workflow',
    assignmentDescription: `Task: Evaluate an AI-assisted workflow for drafting a course description.
1. Write a prompt and generate a first draft using non-sensitive sample information.
2. Improve the prompt once and compare the two results.
3. Verify factual claims and correct anything unsupported.
4. Note one limitation and one privacy or fairness risk.
Submit: A PDF or ZIP with both prompts, the revised draft, your fact-check, and reflection. Do not enter private data.`,
  },
  {
    courseTitle: 'Digital Marketing & Content Strategy',
    videoTitle: 'Digital Marketing Complete Course',
    videoUrl: 'https://www.youtube.com/watch?v=XuUbLHIRyuM',
    videoDescription: 'Explore digital marketing channels, audience research, and campaign measurement.',
    quizTitle: 'Digital Marketing Strategy Quiz',
    quizDescription: 'Review audience-first planning, SEO, and campaign metrics.',
    questions: [
      singleChoice(
        'What is a useful first step when planning a campaign?',
        'Define the audience and the measurable objective',
        ['Choose random channels first', 'Publish without a goal']
      ),
      singleChoice(
        'What does SEO aim to improve?',
        'A website’s visibility in relevant organic search results',
        ['The number of unrelated paid impressions', 'The security of database passwords']
      ),
      singleChoice(
        'What is a KPI?',
        'A measurable indicator linked to an objective',
        ['A decorative campaign slogan', 'A guarantee of future revenue']
      ),
    ],
    assignmentTitle: 'Create a Measurable Campaign Brief',
    assignmentDescription: `Task: Create a one-week campaign to promote a beginner web development course.
1. Define the target audience and one measurable campaign objective.
2. Write a short content idea and select two suitable channels.
3. Create a simple one-week publishing schedule.
4. Choose two KPIs and explain how you will review them.
Submit: A PDF or ZIP with the campaign brief, schedule, and measurement plan.`,
  },
  {
    courseTitle: 'Node.js APIs & Backend Engineering',
    videoTitle: 'Node.js and Express.js - Full Course',
    videoUrl: 'https://www.youtube.com/watch?v=Oe421EPjeBE',
    videoDescription: 'Build a REST API with Node.js and Express and review server-side patterns.',
    quizTitle: 'Node.js API Engineering Quiz',
    quizDescription: 'Check your understanding of routes, validation, and server configuration.',
    questions: [
      singleChoice(
        'What is Express commonly used for?',
        'Building HTTP servers and API routes in Node.js',
        ['Rendering SQL tables directly', 'Replacing the JavaScript runtime']
      ),
      singleChoice(
        'Where should secrets such as API keys be stored?',
        'In protected environment configuration, not committed source code',
        ['In public client-side bundles', 'In route names']
      ),
      singleChoice(
        'Why validate an API request on the server?',
        'Clients can send malformed or untrusted input',
        ['Browsers always send trusted data', 'It removes the need for authorization']
      ),
    ],
    assignmentTitle: 'Build and Document a REST Endpoint',
    assignmentDescription: `Task: Design a Node.js endpoint for enrolling a learner in a course.
1. Define the HTTP method, route, request body, and successful response.
2. Show how the server validates the course ID and request data.
3. Explain how you check authentication and prevent duplicate enrollments.
4. Include one success example and two useful error responses.
Submit: A PDF or ZIP with source code or pseudocode, examples, and a short explanation. Do not include real secrets.`,
  },
] as const;

export async function seedMissingCourseResources(): Promise<{
  videos: number;
  quizzes: number;
  assignments: number;
  assignmentInstructionsUpdated: number;
}> {
  const added = { videos: 0, quizzes: 0, assignments: 0, assignmentInstructionsUpdated: 0 };

  for (const resources of courseResources) {
    const course = await Course.findOne({ title: resources.courseTitle });
    if (!course) continue;

    let module = await Module.findOne({ course: course._id }).sort({ order: 1, createdAt: 1 });
    if (!module) {
      module = await Module.create({
        course: course._id,
        title: 'Module 1: Course Foundations',
        order: 0,
      });
    }

    const videoExists = await Lesson.exists({ course: course._id, type: 'video' });
    if (!videoExists) {
      const moduleLessons = await Lesson.find({ course: course._id, module: module._id }).select(
        'order'
      );
      const nextOrder =
        moduleLessons.reduce((maxOrder, lesson) => Math.max(maxOrder, lesson.order), -1) + 1;

      await Lesson.create({
        course: course._id,
        module: module._id,
        title: resources.videoTitle,
        order: nextOrder,
        type: 'video',
        videoUrl: resources.videoUrl,
        content: resources.videoDescription,
        durationMinutes: 30,
      });
      added.videos += 1;
    }

    const quizExists = await Quiz.exists({ course: course._id });
    if (!quizExists) {
      await Quiz.create({
        course: course._id,
        module: module._id,
        title: resources.quizTitle,
        description: resources.quizDescription,
        timeLimitMinutes: 15,
        passingScore: 70,
        maxAttempts: 3,
        questions: resources.questions,
      });
      added.quizzes += 1;
    }

    const assignment = await Assignment.findOne({ course: course._id });
    if (!assignment) {
      await Assignment.create({
        course: course._id,
        title: resources.assignmentTitle,
        description: resources.assignmentDescription,
        passingMark: 70,
      });
      added.assignments += 1;
    } else if (
      assignment.title === resources.assignmentTitle &&
      assignment.description !== resources.assignmentDescription
    ) {
      assignment.description = resources.assignmentDescription;
      await assignment.save();
      added.assignmentInstructionsUpdated += 1;
    }
  }

  return added;
}
