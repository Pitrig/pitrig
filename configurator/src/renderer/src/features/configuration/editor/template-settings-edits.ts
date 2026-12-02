import type { TemplateOption, TemplateOptionChoice } from '@shared/template-parts'

function freshId(prefix: string, taken: readonly string[]): string {
  let number = taken.length + 1
  while (taken.includes(`${prefix}${number}`)) number += 1
  return `${prefix}${number}`
}

export function addOption(
  options: TemplateOption[],
  names: { option: string; first: string; second: string }
): { options: TemplateOption[]; id: string } {
  const id = freshId('s', options.map((option) => option.id))
  const option: TemplateOption = {
    id,
    name: names.option,
    choices: [
      { id: 'c1', name: names.first, patches: [] },
      { id: 'c2', name: names.second, patches: [] }
    ]
  }
  return { options: [...options, option], id }
}

export function updateOption(
  options: TemplateOption[],
  optionId: string,
  update: (option: TemplateOption) => TemplateOption
): TemplateOption[] {
  return options.map((option) => (option.id === optionId ? update(option) : option))
}

export function addChoice(
  options: TemplateOption[],
  optionId: string,
  name: string
): { options: TemplateOption[]; id: string } {
  const target = options.find((option) => option.id === optionId)
  const id = freshId('c', target?.choices.map((choice) => choice.id) ?? [])
  return {
    options: updateOption(options, optionId, (option) => ({
      ...option,
      choices: [...option.choices, { id, name, patches: [] }]
    })),
    id
  }
}

export function updateChoice(
  options: TemplateOption[],
  optionId: string,
  choiceId: string,
  update: (choice: TemplateOptionChoice) => TemplateOptionChoice
): TemplateOption[] {
  return updateOption(options, optionId, (option) => ({
    ...option,
    choices: option.choices.map((choice) => (choice.id === choiceId ? update(choice) : choice))
  }))
}

export function removeChoice(
  options: TemplateOption[],
  optionId: string,
  choiceId: string
): TemplateOption[] {
  return updateOption(options, optionId, (option) => ({
    ...option,
    choices: option.choices.filter((choice, index) => index === 0 || choice.id !== choiceId)
  }))
}

export function removeOption(options: TemplateOption[], optionId: string): TemplateOption[] {
  return options.filter((option) => option.id !== optionId)
}
