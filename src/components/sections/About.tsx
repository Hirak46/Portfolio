"use client";

import { motion } from "framer-motion";
import { GraduationCap, BookOpen, Download } from "lucide-react";
import profileData from "@/data/profile.json";
import SectionTitle from "@/components/ui/SectionTitle";

export default function About() {
  return (
    <section
      id="about"
      className="min-h-screen py-12 sm:py-16 md:py-20 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-7xl mx-auto">
        <SectionTitle
          title="About Me"
          subtitle="Academic background and research interests"
        />

        {/* Main Content */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="max-w-5xl mx-auto space-y-6"
        >
          {/* Biography */}
          <div className="glass rounded-2xl p-8">
            <h3 className="text-2xl font-bold mb-4 flex items-center gap-3">
              <BookOpen className="w-6 h-6 text-primary-400" />
              Biography
            </h3>

            <p className="text-gray-700 dark:text-gray-300 leading-relaxed text-lg">
              {profileData.bio}
            </p>

            {/* Download CV Button */}
            <motion.a
              href={(profileData as any).cvPath || "/cv/Hirak.pdf"}
              download
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="mt-6 inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary-500 hover:bg-primary-600 rounded-lg transition-colors"
            >
              <Download className="w-5 h-5" />
              Download CV
            </motion.a>
          </div>

          {/* Research Interests */}
          <div className="glass rounded-2xl p-8">
            <h3 className="text-xl font-bold mb-4 text-primary-400">
              Research Interests
            </h3>
            <div className="flex flex-wrap gap-3">
              {profileData.interests.map((interest) => (
                <motion.span
                  key={interest}
                  whileHover={{ scale: 1.05 }}
                  className="px-4 py-2 rounded-full bg-primary-500/20 text-primary-700 dark:text-primary-300 text-sm border border-primary-500/30 hover:bg-primary-500/30 transition-colors"
                >
                  {interest}
                </motion.span>
              ))}
            </div>
          </div>

          {/* Education */}
          <div className="glass rounded-2xl p-8">
            <h3 className="text-2xl font-bold mb-6 flex items-center gap-3 text-gray-900 dark:text-white">
              <GraduationCap className="w-6 h-6 text-primary-400" />
              Education
            </h3>

            <div className="space-y-6">
              {profileData.education.map((edu, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                  className="relative pl-8 pb-6 border-l-2 border-primary-500/30 last:pb-0"
                >
                  <div className="absolute left-0 top-0 w-4 h-4 rounded-full bg-primary-500 -translate-x-[9px]"></div>

                  <div className="space-y-2">
                    <h4 className="text-lg font-semibold text-gray-900 dark:text-white">
                      {edu.degree}
                    </h4>
                    <p className="text-primary-400 font-medium">
                      {edu.institution}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {edu.year}
                    </p>
                    <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
                      {edu.description}
                    </p>
                    {edu.thesis && edu.thesis.length > 0 && (
                      <div className="pt-2">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
                          Master&apos;s Thesis
                        </p>
                        <ul className="space-y-2">
                          {edu.thesis.map((t) => (
                            <li
                              key={t.title}
                              className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed"
                            >
                              <span className="font-medium">{t.title}</span>
                              <span className="block text-gray-600 dark:text-gray-400">
                                {t.venue} · {t.status}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Skills */}
          <div className="glass rounded-2xl p-8">
            <h3 className="text-2xl font-bold mb-6">Skills</h3>
            <div className="space-y-5">
              {[
                { label: "Programming", items: profileData.skills.programming },
                { label: "Platforms", items: profileData.skills.platforms },
                { label: "Tools", items: profileData.skills.tools },
                {
                  label: "Document Creation",
                  items: profileData.skills.documentation,
                },
                { label: "Languages", items: profileData.skills.languages },
                { label: "Soft Skills", items: profileData.skills.soft },
              ]
                .filter((group) => group.items && group.items.length > 0)
                .map((group) => (
                  <div key={group.label}>
                    <p className="text-sm font-semibold text-primary-400 mb-2">
                      {group.label}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {group.items.map((skill) => (
                        <motion.span
                          key={skill}
                          whileHover={{ scale: 1.05, y: -2 }}
                          className="px-3 py-1.5 rounded-lg bg-gradient-to-br from-primary-500/10 to-purple-500/10 border border-primary-500/20 hover:border-primary-500/40 text-sm text-gray-800 dark:text-gray-200 transition-all"
                        >
                          {skill}
                        </motion.span>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
