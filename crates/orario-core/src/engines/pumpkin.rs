//! Pumpkin (TU Delft): lazy clause generation CP solver, pure Rust, MIT/Apache.
use std::ops::ControlFlow;
use std::time::Duration;

use pumpkin_solver::Solver;
use pumpkin_solver::conflict_resolvers::resolvers::ResolutionResolver;
use pumpkin_solver::core::DefaultBrancher;
use pumpkin_solver::core::optimisation::OptimisationDirection;
use pumpkin_solver::core::optimisation::linear_sat_unsat::LinearSatUnsat;
use pumpkin_solver::core::results::{OptimisationResult, ProblemSolution, SolutionReference};
use pumpkin_solver::core::termination::{TerminationCondition, TimeBudget};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use pumpkin_solver::core::variables::{AffineView, DomainId, TransformableVariable};

use crate::lin::{Engine, Model};

#[derive(Default)]
pub struct Pumpkin {
    /// Set from another thread to stop the search (checked by the solver as it goes).
    pub cancel: Arc<AtomicBool>,
}

/// The time budget, or the cancel flag, whichever comes first.
struct Budget {
    time: TimeBudget,
    cancel: Arc<AtomicBool>,
}

impl TerminationCondition for Budget {
    fn should_stop(&mut self) -> bool {
        self.cancel.load(Ordering::Relaxed) || self.time.should_stop()
    }
}

impl Engine for Pumpkin {
    fn name(&self) -> &'static str {
        "pumpkin"
    }

    fn solve(&self, model: &Model, limit: Duration, _seed: u64) -> Option<Vec<i64>> {
        let mut solver = Solver::default();
        let tag = solver.new_constraint_tag();
        let vars: Vec<DomainId> = model.bounds.iter().map(|&(lo, hi)| solver.new_bounded_integer(lo as i32, hi as i32)).collect();
        let affine = |terms: &[(i64, crate::lin::Var)]| -> Vec<AffineView<DomainId>> { terms.iter().map(|&(c, v)| vars[v.0 as usize].scaled(c as i32)).collect() };
        for c in &model.constraints {
            let t = affine(&c.terms);
            match (c.lo, c.hi) {
                (Some(lo), Some(hi)) if lo == hi => {
                    let _ = solver.add_constraint(pumpkin_solver::equals(t, lo as i32, tag)).post();
                }
                (lo, hi) => {
                    if let Some(hi) = hi {
                        let _ = solver.add_constraint(pumpkin_solver::less_than_or_equals(t.clone(), hi as i32, tag)).post();
                    }
                    if let Some(lo) = lo {
                        let _ = solver.add_constraint(pumpkin_solver::greater_than_or_equals(t, lo as i32, tag)).post();
                    }
                }
            }
        }
        let max: i64 = model.objective.iter().map(|(c, v)| c.abs() * model.bounds[v.0 as usize].1.abs().max(model.bounds[v.0 as usize].0.abs())).sum();
        let obj = solver.new_bounded_integer(0, max.min(i32::MAX as i64) as i32);
        let mut terms = affine(&model.objective);
        terms.push(obj.scaled(-1));
        let _ = solver.add_constraint(pumpkin_solver::equals(terms, 0, tag)).post();

        let mut brancher = solver.default_brancher();
        let mut resolver = ResolutionResolver::default();
        let mut budget = Budget { time: TimeBudget::starting_now(limit), cancel: self.cancel.clone() };
        let callback = |_: &Solver, _: SolutionReference, _: &DefaultBrancher, _: &ResolutionResolver| -> ControlFlow<()> { ControlFlow::Continue(()) };
        let result = solver.optimise(&mut brancher, &mut budget, &mut resolver, LinearSatUnsat::new(OptimisationDirection::Minimise, obj, callback));
        let read = |s: &dyn Fn(DomainId) -> i32| vars.iter().map(|&v| s(v) as i64).collect::<Vec<_>>();
        match result {
            OptimisationResult::Optimal(s) | OptimisationResult::Satisfiable(s) | OptimisationResult::Stopped(s, _) => Some(read(&|v| s.get_integer_value(v))),
            OptimisationResult::Unsatisfiable | OptimisationResult::Unknown => None,
        }
    }
}
