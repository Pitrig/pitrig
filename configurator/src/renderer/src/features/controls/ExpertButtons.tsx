import { MAXIMUM_INPUT_BUTTONS, MAXIMUM_INPUT_SOURCES } from '@shared/configuration-schema'
import { arrayOf } from '@shared/configuration-access'
import { t } from '@shared/ui-text'
import { cn } from '@/lib/utils'
import { useDeviceStore } from '@/features/device/device-store'
import { withEditGroup } from '@/features/device/edit-group'
import { TextInput } from '@/features/configuration/inspector/fields'
import { AddButton, RemoveButton } from '@/features/configuration/inspector/widget-editors'
import { removeBindingsOf } from '@/features/configuration/dashboard-editor'
import { describeBindings } from './action-rows'
import { armOther } from './assign-store'
import { CaptureButton, InputChip, Lamp } from './input-parts'
import { buttonLit, inputLit, useInputTester, type InputCapture } from './input-tester'
import {
  addButton,
  assignInput,
  buttonIndicesOf,
  clearButton,
  inputButtonsOf,
  removeInput,
  renameButton
} from './inputs-document'

function captureOf(index: number): InputCapture {
  return { key: `button:${index}`, take: (input) => assignInput({ kind: 'button', index }, input) }
}

function removeRow(index: number): void {
  withEditGroup(() => {
    clearButton(index)
    removeBindingsOf(index + 1)
  })
}

export function ExpertButtons({ listening }: { listening: boolean }): React.JSX.Element {
  const draft = useDeviceStore((state) => state.draft)
  const tester = useInputTester()
  const buttons = inputButtonsOf(draft)
  const indices = buttonIndicesOf(draft)
  const described = describeBindings(draft)
  return (
    <div className="space-y-3">
      <p className="text-muted-foreground">{t('controls.experts.controlsAndEvents')}</p>
      <div className="space-y-1.5">
        {indices.length === 0 ? (
          <p className="text-muted-foreground">{t('controls.experts.noButtons')}</p>
        ) : null}
        {indices.map((index) => {
          const button = buttons[index]
          const sources = arrayOf(button?.sources)
          const lit = buttonLit(tester, index, button)
          const placeholder = t('controls.document.buttonNumber', { number: index + 1 })
          const actions = described.filter((entry) => entry.button === index + 1).map((entry) => entry.text)
          return (
            <div
              key={index}
              className={cn(
                'grid gap-x-4 gap-y-1.5 rounded-md border px-2 py-2 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
                lit ? 'border-emerald-400/50 bg-emerald-400/5' : undefined
              )}
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center gap-2">
                  <Lamp lit={lit} />
                  <span className="w-5 flex-none text-right tabular-nums text-muted-foreground">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <TextInput
                      value={button?.name ?? ''}
                      placeholder={placeholder}
                      onChange={(name) => renameButton(index, name)}
                    />
                  </div>
                  <RemoveButton
                    label={t('controls.buttonList.removeName', { name: button?.name || placeholder })}
                    onClick={() => removeRow(index)}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1 pl-[2.375rem]">
                  {sources.map((source) =>
                    source.id ? (
                      <InputChip
                        key={source.id}
                        id={source.id}
                        lit={inputLit(tester, source.id)}
                        onRemove={() => removeInput(source.id ?? '')}
                      />
                    ) : null
                  )}
                  <CaptureButton
                    capture={captureOf(index)}
                    disabled={!listening || sources.length >= MAXIMUM_INPUT_SOURCES}
                    title={
                      !listening
                        ? t('controls.buttonList.startSimhubToAssign')
                        : sources.length >= MAXIMUM_INPUT_SOURCES
                          ? t('controls.buttonList.fourInputsAtMost', { count: MAXIMUM_INPUT_SOURCES })
                          : t('controls.buttonList.pressAssignThenTheButton')
                    }
                  />
                </div>
              </div>
              <div className="min-w-0 self-center text-muted-foreground">
                {actions.length > 0 ? actions.join(', ') : t('controls.experts.noAction')}
              </div>
            </div>
          )
        })}
        {indices.length >= MAXIMUM_INPUT_BUTTONS ? (
          <p className="text-muted-foreground">
            {t('controls.buttonList.allButtonsUsed', { count: MAXIMUM_INPUT_BUTTONS })}
          </p>
        ) : (
          <AddButton
            label={t('controls.buttonList.addButton')}
            onClick={() => {
              const index = addButton(draft)
              if (index !== undefined && listening) armOther(captureOf(index))
            }}
          />
        )}
      </div>
    </div>
  )
}
