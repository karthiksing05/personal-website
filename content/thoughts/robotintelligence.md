+++
title = "my robotics intelligence thesis (refined)"
date = "2026-12-31"
author = "Karthik Singaravadivelan"
cover = ""
description = "i could not be more excited for 2027"
draft = false
+++

This blog post was rewritten comprehensively three times over the past month because life has simply been changing so much. TL;DR - for the past semester, I've pivoted into the physical AI space due to my increasing lack of faith in the sole study of my cognitive science pursuits. I'll provide some brief context for my transition (though I expect a more comprehensive blog post to detail my now paradoxical response to AI). Also, if you've been here before, you may notice that I've changed up the website look a little bit :)

The pivot came from two places. The first was a pining for my robotics background, which I've written about [before](/thoughts/proofoflife). The second was excitement about the fact that I had a hot take against the frontier, which was that VLAs (vision-language-action models, which go straight from camera images and an instruction to robot motion) sucked. My logic was that they incorrectly accounted for the two types of intelligence that robots need to have. Of course, the physical AI space has seen a lot of growth in just the past two months, so I felt this post was necessary, both as a mental exercise to analyze my thoughts and as a way to direct my effort wisely to next steps.

Does this mean I'm giving up on cognitive science? No, but my life will look quite different for the foreseeable future as I dive into more of robotics. I'll always be grateful to my (limited) cognitive science forays for the biases and philosophies they've given me, and I'm excited to merge them with my career now and in the future.

I should also mention that exactly a year ago, I [predicted](/thoughts/aibubble) that the intellectual bubble around scaling AI was sure to pop in 2026. Suffice it to say, it did not (though I did call the exploration in smart robotics!). I'll reflect on that properly in the longer post, so for now, let's talk about robots.

This post is heavily inspired by [this one](https://itcanthink.substack.com/p/is-robot-learning-over?r=3uj5js) from Chris Paxton, which I found INCREDIBLY well written, providing a great documentation of most major robotics events from the past couple months and a cleanly written summary of where the future and gaps in the physical AI space are.

> It is comparatively easy to make computers exhibit adult level performance on intelligence tests or playing checkers, and difficult or impossible to give them the skills of a one-year-old when it comes to perception and mobility. *- Hans Moravec, Austrian-born Canadian roboticist*

# the robot-use-agent moment

A *robot-use agent* (RUA) is a general-purpose LLM that controls a robot the way it would use any other tool: it looks through the cameras, decides on a move, and checks what happened ([Phillip Isola's essay](https://web.mit.edu/phillipi/www/writing/robot-use-agents.html) is a great introduction). To me, the RUA moment was when GPT-6 Astra one-shotted (okay, [five-shotted](https://www.understandingrobots.org/p/openais-astra-model-is-shockingly)) [a painting](https://x.com/cdngdev/status/2097339677128982873) with a robotic arm and the entirety of the world exploded for a solid two days. From then, there have been countless post-trained Qwens, Gemmas, and more entering the scene, and most of the popular robotics benchmarks today are saturated in accuracy (the ones that aren't are much more interesting, and I'll get to them below).

Fundamentally, RUAs make a lot of sense because LLMs have compressed a lot of general world knowledge into their weights, and show wonderful interpolation capabilities with respect to their data distribution. The primary claim against RUAs is that they are slow: in [one study](https://arxiv.org/abs/2609.38537), a 30-second locomotion run took Astra 250 calls at about 40 seconds each, with the physics paused while it was thinking. The real world, unfortunately, does not pause for us.

# moving beyond the monolithic model

While RUAs shook up the scene, monolithic model players weren't done. With Physical Intelligence's newest release of [π1](https://www.pi.website/blog/pi1), as well as Dream Labs' explosive release of [Dream-1](https://dreamlabs.ai/research/dream-1/) with their modified World-Action-Model (WAM), it's clear that we've moved far beyond the traditional VLA / WAM setup. Most monolithic setups are much more than a pretrained scene representation encoder bolted to a flow-matching action head - there are a couple main discoveries I really want to highlight:

*   **The Importance of Grounding:** by grounding, I mean training with physical embodiment data as the learning target, rather than attaching actions to a model that only ever learned from images and text. π1 learns vision and actions jointly, with a vision encoder that Physical Intelligence [trained from scratch in-house](https://www.alphaxiv.org/abs/2612.action-native-robot-reasoning-control), so what it sees is shaped by what it has to do.
*   **Intrinsic Optimality Conditioning:** as unveiled in [π*0.6](https://arxiv.org/abs/2511.14759), Physical Intelligence has recently focused on training with good *and* bad actions, each labeled by whether it did better than expected, and then asking the model for the good ones when it's deployed.
*   **Extensive QC for Data:** Physical Intelligence took great care with their data for π1 (they pretrain so much of it from the ground up that they probably have a pretty extensive pipeline), and I'm sure that's one of the biggest reasons they were able to bootstrap such high fidelity.

Even with all three of these, my hot take on VLAs remains strong. I just think that they're differently scoped: a VLA is a really good piece of a robot's intelligence rather than all of it, which I'll get to below.

# what do we actually want from a robot?

With all of this progress, I think it's easy to assume that the goal is one giant brain that can run any robot on any task. I'd like to propose something a little different: in most deployments, you don't need a lot of what many people call "intelligence" at all.

As of 2022, about [77% of the world's installed industrial robots](https://www.wipo.int/en/web/global-innovation-index/w/blogs/2024/robotics-industry) were used for just three things: handling, welding, and assembly. According to [Epoch AI](https://epoch.ai/publications/where-autonomy-works-evaluating-robot-capabilities-in-2026), the large majority of deployed industrial robots follow scripted or teleoperated routines, and they are extremely useful anyway! Generally, the point of robotics is rarely to be unified and general. Most robots are hardware-specialized, and so in most cases, they are also software-specialized: a welding arm has no reason to know how to fold a shirt.

This is also how I feel about humanoids. I believe they are a necessary "transition robot", in that they're easily integratable into our current society owing largely to their form factor, but they are NOT the end solution for most of the things we'd want a robot to do.

I don't think this makes general models any less important, but I do think it changes what they're for: general intelligence matters because it is what creates the specialized software. The goal then becomes not just about creating software fast, but making sure it can effectively do the task.

## the 99% case

What does "effectively" mean? I'd argue it means *fast* and *reliable*, and reliability is much harsher than it sounds. If a robot gets each step right 99% of the time, a job with twenty steps only comes out right about 82% of the time. Dyna's napkin-folding robot, which I think is one of the most impressive results in the field, folded over [850 napkins in 24 hours at a 99.4% success rate](https://www.dyna.co/research/dyna-1), and that is still about five bad napkins a day. Nobody minds a bad napkin, but I'd feel very differently about five bad car doors.

A demo asks whether a robot *can* do something, while a deployment asks whether it will do it again, at the same speed, ten thousand times in a row. It is this second question that I'm the most interested in.

# the challenges of robot intelligence

This leaves the cases that can't be scripted: the part that arrives crooked, or the kitchen that nobody has ever seen before. For these, we do need intelligence, but robotic intelligence is NOT just generalized problem-solving! The way I like to think about it is in two parts:

*   **Generalized problem-solving** tells you the general scope of what needs to be done to solve a given problem.
*   **Embodied reasoning** tells you the process by which you can derive efficient execution to solving that problem, depending on your sensor data as inputs.

My favorite evidence for this split is [ZAP](https://arxiv.org/abs/2610.35817), where a Qwen model with no robot training came up with the right plan in 95% of scenes, but only 36% of its motions were correct. Cognitive science has known about a similar split in humans for a long time: the patient H.M., who could not form new conscious memories, picked up a mirror-drawing skill and kept it across three days, with [no recollection of ever having done it](https://doi.org/10.1016/j.neuron.2008.12.023). We're so good at the embodied part that we rarely notice ourselves doing it, let alone write it down for an LLM to read.

## an audit of what's left

If this split is real, it should show up in which benchmarks are still unsolved, so I went and checked. Here are the best published scores I could find as of today:

| benchmark | what it tests | best score |
|---|---|---|
| LIBERO, SimplerEnv, RoboTwin 2.0 | short tabletop tasks in simulation | [saturated](https://arxiv.org/abs/2611.37509) |
| RoboLab-120 | varied tabletop tasks in simulation | [85.6%](https://arxiv.org/abs/2611.09892) |
| RoboDojo | 42 two-armed tasks in simulation | [64 out of 100](https://arxiv.org/abs/2611.01112) |
| BEHAVIOR Challenge | 100 long household tasks in simulation | [48.2%](https://robot-learning-collective.github.io/behavior-1k-2026/), up from [12.4%](https://behavior.stanford.edu/challenge/archive/2025/leaderboard.html) for last year's winner |
| LLM4Robot-Bench | the same tasks in simulation and on real arms, by contact difficulty | [80.0%, then 47.6%, then 0%](https://arxiv.org/abs/2610.34527) on the real arms |
| Six Easy Tasks | everyday tasks on real arms, like capping a bottle | [1.7%](https://x.com/robocurve/status/2131789585038676179) |

What's left doesn't split cleanly into simulation and the real world. Apple's [AMP1](https://arxiv.org/abs/2611.09892), the same system that leads the RoboLab row, succeeded on 104 of 108 trials with real robots. What I find much more telling is LLM4Robot-Bench, which holds the model and the robot fixed and only makes the *contact* harder. Astra goes from 80% when it just has to line things up, to 47.6% when it has to regulate force, to zero when it has to do both while changing its grip, and the simulated version drops off in a similar way (it's only three tries per task, so I'd trust the trend more than the exact numbers). [ContactBench](https://arxiv.org/abs/2610.24512) similarly finds that vision-only policies struggle to sense and respond to contact, and that adding touch sensors didn't meaningfully help yet.

Thus, I'd group most of what's left into one cluster: tasks where knowing the plan isn't enough, because the right action depends on what you feel in the moment. It isn't the only cluster (long tasks and [open-ended tasks in randomized scenes](https://arxiv.org/abs/2611.37509) are still hard too), but it's the one I find the most interesting, because it is exactly the embodied half.

I'd like to call attention to one benchmark in there that's piqued my interest for a while: Robocurve recently released the ["Six Easy Tasks"](https://robocurve.org/blog/six-easy-tasks/) benchmark, where a person teleoperating the same arms scores 100%. The hardware is already good enough, which means that what's left is ours to figure out! I've also been running robots for some independent work on a set of physical tasks, and they fail miserably, in part because of the physical dexterity and unique stimuli of the physical world. Finally, there's [this X post](https://x.com/olivercameron/status/2137609618696384737) from Oliver Cameron. I'm not going to spoil it, but suffice it to say, there's a LONG way to go.

# a systemic pursuit of robot intelligence

RUAs and VLAs have always been strong monolithic models, but the benefit of a *system* is that each part only has to do what it's good at. Many have discussed the idea of a "System-1 / System-2" setup, and [some](https://arxiv.org/abs/2611.18359) have added a System 0 underneath. Here's how I define the three:

*   **System 2** is a large frontier model that is slow and deliberate. It handles problems nobody has seen before, judges whether things actually worked, and notices when the same reasoning keeps repeating, so that it can be turned into a skill.
*   **System 1** is a smaller, faster model that runs alongside the robot. It handles whatever no skill covers yet, mostly by chaining together the skills that already exist.
*   **System 0** is everything that runs without anyone thinking about it: the models and code in charge of one part each, like finding an object, estimating depth, or closing a gripper until the contact feels right.

Generalized problem-solving lives at the top of this stack, and frontier labs are improving it for us every few months. Embodied reasoning has to end up at the bottom, because contact happens much faster than a large model can think. This is why I believe that the moat is in creating effective System 0s. Knowing what to do is getting cheap, and moving an arm has been cheap for a while; the hard part is finding out *how*, for this robot, this object, and this goal, and then keeping it.

One recent approach that arose from this line of thinking is [Harness VLA](https://arxiv.org/abs/2607.08448), which gives an agent a frozen VLA as one of its tools, to be called when contact gets tricky and retried when it fails. I like this a lot, because it means that VLAs don't have to account for both types of intelligence anymore: they get to be a really good System 0.

I converged on this thesis with my team at a hackathon, [MakeCU](https://devpost.com/software/robot-as-a-verifier), where we iterated on a robotic harness leveraging a frontier model as System 2 and a smaller frontier model as System 1. I became convinced that it was valuable because of how sustainable the interaction was, and because of how sharply it converged (albeit on a fixed scene) in less than 24 hours. A large model is the right tool for discovering how to do something, but it's the wrong tool for doing it every single time.

# creating better tools and a new paradigm

Now, if we assume that physical AI will follow a trend that mimics general intelligence as forecasted by LLM capabilities (not unreasonable considering the current trend physical AI is on and the added precondition that LLMs exist to help accelerate development), then the largest moat (if any) remains giving frontier intelligence solutions the right tools to accomplish these tasks. Many call these tools *skills*, and they are the System 0s I described above. There are two ways of making them that I'm the most excited about.

## code

One of my initial theses (which has recently been coined by Jiayi Weng, or @Trinkle, more formally as [Heuristic Learning](https://trinkle23897.github.io/beating-neural-nets/)) is the notion of LLMs steering the compilation of code to do large-scale tasks rather than neural networks, citing code to be a more effective basis for physical AI owing to determinism, heightened (LLM-aware) interpretability, and compute-sustainability. Indeed, the notion of LLMs creating code appears to be an extension of the systemic intelligence thesis, and I think one of the most important parts of it is that you only have to reason once. Weng writes that "a reflex might just be a cache for intelligence," and I love this framing, because it means that a general model can think hard about a task and leave behind something small, fast, and specialized, which is exactly what the 99% case is asking for!

## simulation

The tool I'm MOST excited about is simulation. Every try on a real robot costs real time, needs someone to reset the scene, and occasionally breaks something, whereas a simulator can run thousands of tries at once, overnight, with nobody watching. A strategy for opening a jar can be shared between robots, but how hard to squeeze has to be learned by each one through practice, and simulation is how we get enough practice.

The early results here are kind of insane. The same ZAP model that got 36% of its motions right went on to match Astra on real-world tasks after training in simulation, while running 3x faster and 17x cheaper. It's also worth noting that in this excellent paper called ["Rehearse, Then Act"](https://arxiv.org/abs/2612.12095), researchers discuss the value of giving RUAs the tool of a simulator with which to create lighter copies of the scene, so that a robot can play its plan forward before it ever moves, much like how we picture a movement before we make it.

Simulation also gives us *self-play*, which I see as one additional mechanism for creating robust, high-performing robot algorithms. In 2017, [AlphaGo Zero](https://doi.org/10.1038/nature24270) surpassed every previous version of itself without seeing a single human game, purely by playing against itself. Imagine a robot that spends the night inventing harder and harder versions of its own job, and shows up the next morning better at it! Contact and friction are still hard to simulate well, so reality has to teach the simulator before the simulator can teach the robot, but [Narcissus](https://arxiv.org/abs/2612.26114) can already build these digital copies from ordinary robot video.

I leave this section intentionally vague for now, as my friends and I are working on some theoretically exciting stuff for which we need more evidence, but my general claim is that I'm excited to see all of the solutions I've discussed above marrying into each other to result in something truly awesome. We have a decent way to go, and the speed at which we reach there will come down to how fast we can adapt to the curve.

# q.e.d.

If there's one thing I'm excited about in particular, it's the robot that needs to think less every day. I want to see general models that work out a new task once, simulators where they can practice the parts that can only be learned by doing, and a growing library of System 0s that keeps everything they learned, so that the robot in front of you can simply do its job, quickly, every single time. I think that embodied intelligence gets solved one effective System 0 at a time. I'll probably be posting more results on my main socials, and I am incredibly excited to understand the dynamics of this field as it grows.

Both regrettably and optimistically, I fear I have become more [bitter-lesson](http://www.incompleteideas.net/IncIdeas/BitterLesson.html)-pilled than ever: regrettably, because I've always felt like there had to have been a more elegant solution for intelligence, and optimistically, because the problems are getting solved whether or not the solution is the one I would have picked.

A friend recently told me that to regain purpose in this constantly changing world, we must be attached to the fact that the problems are getting solved and less so to the process by which the problems get solved (and our personal hand in these processes). I cling to this philosophy while learning to rebuild my identity outside of the work that I do, but regardless, I think 2027 will be a very exciting year for all of humanity. I look forward to meeting new people, growing within and outside of my career, and continuing to grow closer to the secrets of the universe. Happy New Year to everyone reading this, and if you ever want to talk, know that I'm always open to it!

Cheers to the community we build in the face of the unknown.

*- Karthik*
